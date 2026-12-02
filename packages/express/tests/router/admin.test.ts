import express, { type Request, type RequestHandler } from 'express'
import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AdminMongoAdapter } from '../../src/storage/mongodb/adapter.js'
import { createAdminRouter } from '../../src/router/admin.js'
import { defaultErrorHandler } from '../../src/middleware/error-handler.js'
import { hashToken } from '../../src/utils/hash.js'
import type { ExpressLogger } from '../../src/logger/expressLogger.js'
import { NebulaExpressErrorCode } from '../../src/errors/errorCode.js'

import { expectErrorResponse } from '../fixtures/assertions.js'
import { setupExpressTestDatabase } from '../fixtures/database.js'

const SESSION_COOKIE = 'nebula_admin_session'
const ADMIN_USERNAME = 'test-admin'
const ADMIN_PASSWORD = 'test-password'

describe('Admin router', () => {
	const database = setupExpressTestDatabase()

	let adminStorage: AdminMongoAdapter
	let adminAuth: RequestHandler
	let logger: ExpressLogger
	let writeLogger: ReturnType<typeof vi.fn>

	function createApp(storage?: AdminMongoAdapter) {
		const app = express()

		app.use(express.json())

		app.use((req, _res, next) => {
			const requestWithCookies = req as Request & {
				cookies?: Record<string, string>
			}

			requestWithCookies.cookies = Object.fromEntries(
				(req.headers.cookie ?? '')
					.split(';')
					.map((part) => part.trim())
					.filter(Boolean)
					.map((part) => {
						const separator = part.indexOf('=')

						return [part.slice(0, separator), decodeURIComponent(part.slice(separator + 1))]
					}),
			)

			next()
		})

		app.use('/_nebula/admin', createAdminRouter(adminAuth, storage, logger))

		app.use(defaultErrorHandler)

		return app
	}

	async function createAdmin() {
		await adminStorage.initializeAdmin({
			username: ADMIN_USERNAME,
			password: ADMIN_PASSWORD,
		})

		return adminStorage.findAdminByUsername(ADMIN_USERNAME)
	}

	beforeEach(async () => {
		adminStorage = new AdminMongoAdapter(database.connection)
		await adminStorage.initialize()

		adminAuth = (_req, _res, next) => next()

		writeLogger = vi.fn().mockResolvedValue(undefined)

		logger = {
			write: writeLogger,
		} as unknown as ExpressLogger
	})

	describe('POST /login', () => {
		it('should reject login when built-in admin authentication is disabled', async () => {
			const app = createApp()

			const response = await request(app).post('/_nebula/admin/login').send({
				username: ADMIN_USERNAME,
				password: ADMIN_PASSWORD,
			})

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'Built-in admin authentication is not enabled. Use your configured authentication middleware.',
			)
		})

		it('should reject requests with missing credentials', async () => {
			await createAdmin()

			const app = createApp(adminStorage)

			const response = await request(app)
				.post('/_nebula/admin/login')
				.send({ username: ADMIN_USERNAME })

			expectErrorResponse(
				response,
				400,
				NebulaExpressErrorCode.INVALID_REQUEST,
				'Username and password are required.',
			)
		})

		it('should reject empty credentials', async () => {
			await createAdmin()

			const app = createApp(adminStorage)

			const response = await request(app).post('/_nebula/admin/login').send({
				username: '   ',
				password: '',
			})

			expectErrorResponse(
				response,
				400,
				NebulaExpressErrorCode.INVALID_REQUEST,
				'Username and password are required.',
			)
		})

		it('should reject non-string credentials', async () => {
			await createAdmin()

			const app = createApp(adminStorage)

			const response = await request(app).post('/_nebula/admin/login').send({
				username: 123,
				password: true,
			})

			expectErrorResponse(
				response,
				400,
				NebulaExpressErrorCode.INVALID_REQUEST,
				'Username and password are required.',
			)
		})

		it('should reject an unknown username', async () => {
			await createAdmin()

			const app = createApp(adminStorage)

			const response = await request(app).post('/_nebula/admin/login').send({
				username: 'unknown-admin',
				password: ADMIN_PASSWORD,
			})

			expectErrorResponse(
				response,
				401,
				NebulaExpressErrorCode.AUTHENTICATION_REQUIRED,
				'Invalid username or password.',
			)

			expect(writeLogger).toHaveBeenCalledWith(
				expect.objectContaining({
					level: 'warn',
					service: 'admin',
					event: 'admin.login_failed',
				}),
			)
		})

		it('should reject an incorrect password', async () => {
			await createAdmin()

			const app = createApp(adminStorage)

			const response = await request(app).post('/_nebula/admin/login').send({
				username: ADMIN_USERNAME,
				password: 'wrong-password',
			})

			expectErrorResponse(
				response,
				401,
				NebulaExpressErrorCode.AUTHENTICATION_REQUIRED,
				'Invalid username or password.',
			)
		})

		it('should reject disabled admin accounts', async () => {
			const admin = await createAdmin()

			expect(admin).not.toBeNull()

			await adminStorage.updateAdmin(admin!.id, {
				disabledAt: new Date(),
			})

			const app = createApp(adminStorage)

			const response = await request(app).post('/_nebula/admin/login').send({
				username: ADMIN_USERNAME,
				password: ADMIN_PASSWORD,
			})

			expectErrorResponse(
				response,
				401,
				NebulaExpressErrorCode.AUTHENTICATION_REQUIRED,
				'Invalid username or password.',
			)
		})

		it('should successfully authenticate an admin', async () => {
			await createAdmin()

			const app = createApp(adminStorage)

			const response = await request(app).post('/_nebula/admin/login').send({
				username: ADMIN_USERNAME,
				password: ADMIN_PASSWORD,
			})

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				message: 'Successfully authenticated.',
			})

			const cookies = response.headers['set-cookie'] as unknown as string[]

			expect(cookies).toBeDefined()

			const sessionCookie = cookies.find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`))

			expect(sessionCookie).toBeDefined()
			expect(sessionCookie).toContain('HttpOnly')
			expect(sessionCookie).toContain('SameSite=Strict')

			const sessionCount = await database.connection
				.collection('nebula_admin_session')
				.countDocuments()

			expect(sessionCount).toBe(1)

			expect(writeLogger).toHaveBeenCalledWith(
				expect.objectContaining({
					level: 'info',
					service: 'admin',
					event: 'admin.login_succeeded',
				}),
			)
		})

		it('should normalize usernames during login', async () => {
			await createAdmin()

			const app = createApp(adminStorage)

			const response = await request(app)
				.post('/_nebula/admin/login')
				.send({
					username: `  ${ADMIN_USERNAME.toUpperCase()}  `,
					password: ADMIN_PASSWORD,
				})

			expect(response.status).toBe(200)
		})
	})

	describe('POST /logout', () => {
		it('should reject logout when built-in admin authentication is disabled', async () => {
			const app = createApp()

			const response = await request(app).post('/_nebula/admin/logout')

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'Built-in admin authentication is not enabled. Use your configured authentication middleware.',
			)
		})

		it('should successfully log out without a session cookie', async () => {
			const app = createApp(adminStorage)

			const response = await request(app).post('/_nebula/admin/logout')

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				message: 'Successfully logged out.',
			})

			expect(response.headers['set-cookie']).toBeDefined()
		})

		it('should delete the admin session when a valid cookie is provided', async () => {
			const admin = await createAdmin()

			const token = 'test-session-token'
			const sessionId = 'test-session-id'

			await adminStorage.createSession({
				id: sessionId,
				adminId: admin!.id,
				tokenHash: hashToken(token),
				expiresAt: new Date(Date.now() + 60_000),
			})

			const app = createApp(adminStorage)

			const response = await request(app)
				.post('/_nebula/admin/logout')
				.set('Cookie', `${SESSION_COOKIE}=${token}`)

			expect(response.status).toBe(200)

			const session = await database.connection
				.collection('nebula_admin_session')
				.findOne({ id: sessionId })

			expect(session).toBeNull()

			expect(writeLogger).toHaveBeenCalledWith(
				expect.objectContaining({
					level: 'info',
					service: 'admin',
					event: 'admin.logout',
				}),
			)
		})

		it('should not fail when the session cookie is invalid', async () => {
			const app = createApp(adminStorage)

			const response = await request(app)
				.post('/_nebula/admin/logout')
				.set('Cookie', `${SESSION_COOKIE}=invalid-token`)

			expect(response.status).toBe(200)

			expect(writeLogger).not.toHaveBeenCalled()
		})
	})

	describe('GET /session', () => {
		it('should allow requests that pass the admin authentication middleware', async () => {
			const app = createApp(adminStorage)

			const response = await request(app).get('/_nebula/admin/session')

			expect(response.status).toBe(200)
		})

		it('should reject requests blocked by the admin authentication middleware', async () => {
			adminAuth = (_req, res) => {
				res.sendStatus(401)
			}

			const app = createApp(adminStorage)

			const response = await request(app).get('/_nebula/admin/session')

			expect(response.status).toBe(401)
		})
	})
})
