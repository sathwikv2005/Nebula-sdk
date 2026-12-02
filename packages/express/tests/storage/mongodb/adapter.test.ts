import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AdminMongoAdapter } from '../../../src/storage/mongodb/adapter.js'
import type { Admin } from '../../../src/storage/mongodb/models/admin.js'
import type { AdminSession } from '../../../src/storage/mongodb/models/adminSession.js'
import { hashPassword, hashToken, verifyPassword } from '../../../src/utils/hash.js'

import { setupExpressTestDatabase } from '../../fixtures/database.js'

const ADMIN_ID = 'admin-123'
const SESSION_ID = 'session-123'
const PASSWORD = 'test-password'
const TOKEN = 'test-session-token'

describe('AdminMongoAdapter', () => {
	const database = setupExpressTestDatabase()

	let adapter: AdminMongoAdapter
	let admin: Admin
	let session: AdminSession

	beforeEach(async () => {
		adapter = new AdminMongoAdapter(database.connection)

		await adapter.initialize()

		admin = {
			id: ADMIN_ID,
			username: 'test-admin',
			passwordHash: await hashPassword(PASSWORD),
			createdAt: new Date(),
			updatedAt: new Date(),
		}

		session = {
			id: SESSION_ID,
			adminId: ADMIN_ID,
			tokenHash: hashToken(TOKEN),
			expiresAt: new Date(Date.now() + 60_000),
		}
	})

	afterEach(() => {
		vi.restoreAllMocks()
	})

	describe('initialize', () => {
		it('should initialize the adapter successfully', async () => {
			await expect(adapter.initialize()).resolves.toBeUndefined()
		})

		it('should support repeated initialization', async () => {
			await adapter.initialize()

			await expect(adapter.initialize()).resolves.toBeUndefined()
		})

		it('should create indexes for both collections', async () => {
			const adminIndexes = await database.connection.collection('nebula_admins').indexes()

			const sessionIndexes = await database.connection.collection('nebula_admin_session').indexes()

			expect(adminIndexes.length).toBeGreaterThan(1)
			expect(sessionIndexes.length).toBeGreaterThan(1)
		})
	})

	describe('createAdmin', () => {
		it('should create an admin account', async () => {
			await adapter.createAdmin(admin)

			const result = await adapter.findAdminByUsername(admin.username)

			expect(result).toMatchObject(admin)
		})

		it('should persist the admin password hash', async () => {
			await adapter.createAdmin(admin)

			const result = await adapter.findAdminByUsername(admin.username)

			expect(result?.passwordHash).toBe(admin.passwordHash)
		})

		it('should support creating multiple admins', async () => {
			await adapter.createAdmin(admin)

			await adapter.createAdmin({
				...admin,
				id: 'admin-456',
				username: 'another-admin',
			})

			const count = await database.connection.collection('nebula_admins').countDocuments()

			expect(count).toBe(2)
		})
	})

	describe('findAdminByUsername', () => {
		beforeEach(async () => {
			await adapter.createAdmin(admin)
		})

		it('should find an admin by username', async () => {
			const result = await adapter.findAdminByUsername(admin.username)

			expect(result).toMatchObject(admin)
		})

		it('should return null when the username does not exist', async () => {
			const result = await adapter.findAdminByUsername('nonexistent-admin')

			expect(result).toBeNull()
		})

		it('should normalize uppercase usernames', async () => {
			const result = await adapter.findAdminByUsername('TEST-ADMIN')

			expect(result).toMatchObject(admin)
		})

		it('should trim surrounding whitespace', async () => {
			const result = await adapter.findAdminByUsername('  test-admin  ')

			expect(result).toMatchObject(admin)
		})

		it('should normalize uppercase usernames with surrounding whitespace', async () => {
			const result = await adapter.findAdminByUsername('  TEST-ADMIN  ')

			expect(result).toMatchObject(admin)
		})

		it('should include the password hash', async () => {
			const result = await adapter.findAdminByUsername(admin.username)

			expect(result?.passwordHash).toBe(admin.passwordHash)
		})
	})

	describe('findAdminById', () => {
		beforeEach(async () => {
			await adapter.createAdmin(admin)
		})

		it('should find an admin by ID', async () => {
			const result = await adapter.findAdminById(ADMIN_ID)

			expect(result).toMatchObject({
				id: ADMIN_ID,
				username: admin.username,
			})
		})

		it('should return null when the admin does not exist', async () => {
			const result = await adapter.findAdminById('nonexistent-admin')

			expect(result).toBeNull()
		})

		it('should not expose the password hash', async () => {
			const result = await adapter.findAdminById(ADMIN_ID)

			expect(result).not.toBeNull()
			expect(result).not.toHaveProperty('passwordHash')
		})
	})

	describe('updateAdmin', () => {
		beforeEach(async () => {
			await adapter.createAdmin(admin)
		})

		it('should update an admin username', async () => {
			await adapter.updateAdmin(ADMIN_ID, {
				username: 'updated-admin',
			})

			const result = await adapter.findAdminById(ADMIN_ID)

			expect(result?.username).toBe('updated-admin')
		})

		it('should update an admin password hash', async () => {
			const passwordHash = await hashPassword('new-password')

			await adapter.updateAdmin(ADMIN_ID, {
				passwordHash,
			})

			const result = await adapter.findAdminByUsername(admin.username)

			expect(result?.passwordHash).toBe(passwordHash)
		})

		it('should disable an admin account', async () => {
			const disabledAt = new Date()

			await adapter.updateAdmin(ADMIN_ID, {
				disabledAt,
			})

			const result = await adapter.findAdminById(ADMIN_ID)

			expect(result?.disabledAt).toEqual(disabledAt)
		})

		it('should preserve fields that are not updated', async () => {
			await adapter.updateAdmin(ADMIN_ID, {
				username: 'updated-admin',
			})

			const result = await adapter.findAdminByUsername('updated-admin')

			expect(result).toMatchObject({
				id: ADMIN_ID,
				username: 'updated-admin',
				passwordHash: admin.passwordHash,
			})
		})

		it('should not create an admin when the ID does not exist', async () => {
			await adapter.updateAdmin('nonexistent-admin', {
				username: 'new-admin',
			})

			const result = await adapter.findAdminById('nonexistent-admin')

			expect(result).toBeNull()
		})
	})

	describe('deleteAdmin', () => {
		beforeEach(async () => {
			await adapter.createAdmin(admin)
		})

		it('should delete an admin account', async () => {
			await adapter.deleteAdmin(ADMIN_ID)

			const result = await adapter.findAdminById(ADMIN_ID)

			expect(result).toBeNull()
		})

		it('should delete all sessions belonging to the admin', async () => {
			await adapter.createSession(session)

			await adapter.createSession({
				...session,
				id: 'session-456',
				tokenHash: hashToken('another-token'),
			})

			await adapter.deleteAdmin(ADMIN_ID)

			const count = await database.connection
				.collection('nebula_admin_session')
				.countDocuments({ adminId: ADMIN_ID })

			expect(count).toBe(0)
		})

		it('should not delete other admins or their sessions', async () => {
			const otherAdmin = {
				...admin,
				id: 'admin-456',
				username: 'another-admin',
			}

			const otherSession = {
				...session,
				id: 'session-456',
				adminId: otherAdmin.id,
				tokenHash: hashToken('another-token'),
			}

			await adapter.createAdmin(otherAdmin)
			await adapter.createSession(session)
			await adapter.createSession(otherSession)

			await adapter.deleteAdmin(ADMIN_ID)

			expect(await adapter.findAdminById(ADMIN_ID)).toBeNull()

			expect(await adapter.findAdminById(otherAdmin.id)).toMatchObject({
				id: otherAdmin.id,
				username: otherAdmin.username,
			})

			expect(await adapter.findSessionByTokenHash(session.tokenHash)).toBeNull()

			expect(await adapter.findSessionByTokenHash(otherSession.tokenHash)).toMatchObject(
				otherSession,
			)
		})

		it('should handle deleting a nonexistent admin', async () => {
			await expect(adapter.deleteAdmin('nonexistent-admin')).resolves.toBeUndefined()

			expect(await adapter.findAdminById(ADMIN_ID)).not.toBeNull()
		})
	})

	describe('createSession', () => {
		beforeEach(async () => {
			await adapter.createAdmin(admin)
		})

		it('should create an admin session', async () => {
			await adapter.createSession(session)

			const result = await adapter.findSessionByTokenHash(session.tokenHash)

			expect(result).toMatchObject(session)
		})

		it('should support multiple sessions for the same admin', async () => {
			await adapter.createSession(session)

			await adapter.createSession({
				...session,
				id: 'session-456',
				tokenHash: hashToken('another-token'),
			})

			const count = await database.connection
				.collection('nebula_admin_session')
				.countDocuments({ adminId: ADMIN_ID })

			expect(count).toBe(2)
		})
	})

	describe('findSessionByTokenHash', () => {
		beforeEach(async () => {
			await adapter.createAdmin(admin)
		})

		it('should find a valid session by token hash', async () => {
			await adapter.createSession(session)

			const result = await adapter.findSessionByTokenHash(session.tokenHash)

			expect(result).toMatchObject(session)
		})

		it('should include the token hash in the returned session', async () => {
			await adapter.createSession(session)

			const result = await adapter.findSessionByTokenHash(session.tokenHash)

			expect(result?.tokenHash).toBe(session.tokenHash)
		})

		it('should return null for an unknown token hash', async () => {
			await adapter.createSession(session)

			const result = await adapter.findSessionByTokenHash(hashToken('nonexistent-token'))

			expect(result).toBeNull()
		})

		it('should not find a session using the raw token', async () => {
			await adapter.createSession(session)

			const result = await adapter.findSessionByTokenHash(TOKEN)

			expect(result).toBeNull()
		})

		it('should not return an expired session', async () => {
			await adapter.createSession({
				...session,
				expiresAt: new Date(Date.now() - 60_000),
			})

			const result = await adapter.findSessionByTokenHash(session.tokenHash)

			expect(result).toBeNull()
		})

		it('should not return a session expiring at the current time', async () => {
			await adapter.createSession({
				...session,
				expiresAt: new Date(),
			})

			const result = await adapter.findSessionByTokenHash(session.tokenHash)

			expect(result).toBeNull()
		})
	})

	describe('deleteSession', () => {
		beforeEach(async () => {
			await adapter.createAdmin(admin)
			await adapter.createSession(session)
		})

		it('should delete a session by ID', async () => {
			await adapter.deleteSession(SESSION_ID)

			const result = await adapter.findSessionByTokenHash(session.tokenHash)

			expect(result).toBeNull()
		})

		it('should not delete other sessions', async () => {
			const otherSession = {
				...session,
				id: 'session-456',
				tokenHash: hashToken('another-token'),
			}

			await adapter.createSession(otherSession)
			await adapter.deleteSession(SESSION_ID)

			expect(await adapter.findSessionByTokenHash(session.tokenHash)).toBeNull()

			expect(await adapter.findSessionByTokenHash(otherSession.tokenHash)).toMatchObject(
				otherSession,
			)
		})

		it('should handle deleting a nonexistent session', async () => {
			await expect(adapter.deleteSession('nonexistent-session')).resolves.toBeUndefined()

			expect(await adapter.findSessionByTokenHash(session.tokenHash)).not.toBeNull()
		})
	})

	describe('deleteAdminSessions', () => {
		beforeEach(async () => {
			await adapter.createAdmin(admin)
		})

		it('should delete all sessions belonging to an admin', async () => {
			await adapter.createSession(session)

			await adapter.createSession({
				...session,
				id: 'session-456',
				tokenHash: hashToken('another-token'),
			})

			await adapter.deleteAdminSessions(ADMIN_ID)

			const count = await database.connection
				.collection('nebula_admin_session')
				.countDocuments({ adminId: ADMIN_ID })

			expect(count).toBe(0)
		})

		it('should not delete sessions belonging to other admins', async () => {
			await adapter.createAdmin({
				...admin,
				id: 'admin-456',
				username: 'another-admin',
			})

			const otherSession = {
				...session,
				id: 'session-456',
				adminId: 'admin-456',
				tokenHash: hashToken('another-token'),
			}

			await adapter.createSession(session)
			await adapter.createSession(otherSession)

			await adapter.deleteAdminSessions(ADMIN_ID)

			expect(await adapter.findSessionByTokenHash(session.tokenHash)).toBeNull()

			expect(await adapter.findSessionByTokenHash(otherSession.tokenHash)).toMatchObject(
				otherSession,
			)
		})

		it('should not delete the admin account itself', async () => {
			await adapter.createSession(session)
			await adapter.deleteAdminSessions(ADMIN_ID)

			expect(await adapter.findAdminById(ADMIN_ID)).not.toBeNull()
		})

		it('should handle admins without sessions', async () => {
			await expect(adapter.deleteAdminSessions(ADMIN_ID)).resolves.toBeUndefined()
		})
	})

	describe('initializeAdmin', () => {
		const credentials = {
			username: 'initial-admin',
			password: 'initial-password',
		}

		beforeEach(() => {
			vi.spyOn(console, 'info').mockImplementation(() => {})
		})

		it('should create the initial admin when no admins exist', async () => {
			const created = await adapter.initializeAdmin(credentials)

			expect(created).toBe(true)

			const result = await adapter.findAdminByUsername(credentials.username)

			expect(result).not.toBeNull()
			expect(result?.username).toBe(credentials.username)
		})

		it('should generate a unique admin ID', async () => {
			await adapter.initializeAdmin(credentials)

			const result = await adapter.findAdminByUsername(credentials.username)

			expect(result?.id).toMatch(
				/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
			)
		})

		it('should hash the initial admin password', async () => {
			await adapter.initializeAdmin(credentials)

			const result = await adapter.findAdminByUsername(credentials.username)

			expect(result).not.toBeNull()
			expect(result?.passwordHash).not.toBe(credentials.password)

			expect(await verifyPassword(credentials.password, result!.passwordHash)).toBe(true)
		})

		it('should skip initialization when an admin already exists', async () => {
			await adapter.createAdmin(admin)

			const created = await adapter.initializeAdmin(credentials)

			expect(created).toBe(false)

			const count = await database.connection.collection('nebula_admins').countDocuments()

			expect(count).toBe(1)
		})

		it('should not create duplicate admins on repeated initialization', async () => {
			const first = await adapter.initializeAdmin(credentials)
			const second = await adapter.initializeAdmin(credentials)

			expect(first).toBe(true)
			expect(second).toBe(false)

			const count = await database.connection.collection('nebula_admins').countDocuments()

			expect(count).toBe(1)
		})

		it('should not overwrite existing admin credentials', async () => {
			await adapter.initializeAdmin(credentials)

			const original = await adapter.findAdminByUsername(credentials.username)

			const created = await adapter.initializeAdmin({
				username: credentials.username,
				password: 'different-password',
			})

			const result = await adapter.findAdminByUsername(credentials.username)

			expect(created).toBe(false)
			expect(result?.id).toBe(original?.id)
			expect(result?.passwordHash).toBe(original?.passwordHash)
		})
	})
})
