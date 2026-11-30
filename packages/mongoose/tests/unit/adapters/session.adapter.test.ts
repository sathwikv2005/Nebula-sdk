import { beforeAll, describe, expect, it } from 'vitest'

import { SessionAdapter } from '../../../src/adapters/session.adapter.js'

import { setupMongooseTestContext } from '../../setup/mongoose.js'
import { createSession } from '../../factories/session.js'

describe('SessionAdapter', () => {
	const db = setupMongooseTestContext()

	let adapter: SessionAdapter

	beforeAll(() => {
		adapter = new SessionAdapter(db.models)
	})

	describe('addSession', () => {
		it('should create a session', async () => {
			const session = createSession()

			await adapter.addSession(session)

			const result = await db.models.Session.findOne({
				id: session.id,
			})
				.select({ _id: 0 })
				.lean()

			expect(result).toMatchObject({
				...session,
				createdAt: new Date(session.createdAt),
				expiresAt: new Date(session.expiresAt),
			})
		})

		it('should replace an existing session for the same device', async () => {
			const original = createSession({
				deviceId: 'device-1',
			})

			const replacement = createSession({
				deviceId: 'device-1',
				applicationId: 'app-2',
			})

			await adapter.addSession(original)
			await adapter.addSession(replacement)

			const result = await db.models.Session.find({
				deviceId: 'device-1',
			})
				.select({ _id: 0 })
				.lean()

			expect(result).toHaveLength(1)
			expect(result[0]).toMatchObject({
				...replacement,
				createdAt: new Date(replacement.createdAt),
				expiresAt: new Date(replacement.expiresAt),
			})
		})
	})

	describe('getSession', () => {
		it('should return a session by token hash', async () => {
			const session = createSession()

			await adapter.addSession(session)

			const result = await adapter.getSession(session.tokenHash)

			expect(result).toMatchObject(session)
		})

		it('should return null when the session does not exist', async () => {
			const result = await adapter.getSession('unknown-token-hash')

			expect(result).toBeNull()
		})

		it('should return null when the session has expired', async () => {
			const session = createSession({
				expiresAt: Date.now() - 1000,
			})

			await adapter.addSession(session)

			const result = await adapter.getSession(session.tokenHash)

			expect(result).toBeNull()
		})

		it('should not include MongoDB _id', async () => {
			const session = createSession()

			await adapter.addSession(session)

			const result = await adapter.getSession(session.tokenHash)

			expect(result).not.toHaveProperty('_id')
		})
	})

	describe('revokeSession', () => {
		it('should revoke a session by id', async () => {
			const session = createSession()

			await adapter.addSession(session)

			const result = await adapter.revokeSession(session.id)

			expect(result).toBe(true)

			const remaining = await db.models.Session.findOne({
				id: session.id,
			})

			expect(remaining).toBeNull()
		})

		it('should return false when the session does not exist', async () => {
			const result = await adapter.revokeSession('unknown-session')

			expect(result).toBe(false)
		})

		it('should not revoke another session', async () => {
			const first = createSession({
				deviceId: 'device-1',
			})

			const second = createSession({
				deviceId: 'device-2',
			})

			await adapter.addSession(first)
			await adapter.addSession(second)

			await adapter.revokeSession(first.id)

			const result = await adapter.getSession(second.tokenHash)

			expect(result).toMatchObject(second)
		})
	})

	describe('revokeDeviceSessions', () => {
		it('should revoke all sessions belonging to a device', async () => {
			const first = createSession({
				deviceId: 'device-1',
			})

			const second = createSession({
				deviceId: 'device-1',
			})

			const other = createSession({
				deviceId: 'device-2',
			})

			await adapter.addSession(first)
			await adapter.addSession(second)
			await adapter.addSession(other)

			const result = await adapter.revokeDeviceSessions('device-1')

			expect(result).toBe(1)

			const remaining = await db.models.Session.find({
				deviceId: 'device-1',
			})

			expect(remaining).toHaveLength(0)

			const otherSession = await adapter.getSession(other.tokenHash)

			expect(otherSession).toMatchObject(other)
		})

		it('should return zero when the device has no sessions', async () => {
			const result = await adapter.revokeDeviceSessions('unknown-device')

			expect(result).toBe(0)
		})
	})

	describe('deleteExpiredSessions', () => {
		it('should delete expired sessions', async () => {
			const expired = createSession({
				expiresAt: Date.now() - 10_000,
			})

			const active = createSession({
				expiresAt: Date.now() + 60_000,
			})

			await adapter.addSession(expired)
			await adapter.addSession(active)

			const result = await adapter.deleteExpiredSessions()

			expect(result).toBe(1)

			const remaining = await db.models.Session.find({})

			expect(remaining).toHaveLength(1)
			expect(remaining[0].id).toBe(active.id)
		})

		it('should use the provided current time', async () => {
			const now = new Date('2026-11-30T12:00:00.000Z')

			const expired = createSession({
				expiresAt: now.getTime() - 1000,
			})

			const active = createSession({
				expiresAt: now.getTime() + 1000,
			})

			await adapter.addSession(expired)
			await adapter.addSession(active)

			const result = await adapter.deleteExpiredSessions(now)

			expect(result).toBe(1)

			const remaining = await db.models.Session.find({}).select({ _id: 0 }).lean()

			expect(remaining).toHaveLength(1)
			expect(remaining[0].id).toBe(active.id)
		})

		it('should delete sessions expiring exactly at the provided time', async () => {
			const now = new Date('2026-11-30T12:00:00.000Z')

			const session = createSession({
				expiresAt: now.getTime(),
			})

			await adapter.addSession(session)

			const result = await adapter.deleteExpiredSessions(now)

			expect(result).toBe(1)
		})

		it('should return zero when no sessions have expired', async () => {
			const session = createSession({
				expiresAt: Date.now() + 60_000,
			})

			await adapter.addSession(session)

			const result = await adapter.deleteExpiredSessions()

			expect(result).toBe(0)
		})

		it('should return zero when there are no sessions', async () => {
			const result = await adapter.deleteExpiredSessions()

			expect(result).toBe(0)
		})
	})
})
