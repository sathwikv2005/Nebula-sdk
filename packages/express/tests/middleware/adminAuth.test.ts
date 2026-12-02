import type { RequestHandler } from 'express'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createAdminAuthMiddleware } from '../../src/middleware/adminAuth.js'
import { defaultErrorHandler } from '../../src/middleware/error-handler.js'
import type { AdminStorageAdapter } from '../../src/storage/adapter.js'
import { NebulaExpressErrorCode } from '../../src/errors/errorCode.js'
import { hashToken } from '../../src/utils/hash.js'

import { createTestApp, createTestClient } from '../fixtures/app.js'
import { expectErrorResponse } from '../fixtures/assertions.js'

const COOKIE_NAME = 'nebula_admin_session'
const TOKEN = 'test-session-token'
const ADMIN_ID = 'admin-123'
const SESSION_ID = 'session-123'

const admin = {
	id: ADMIN_ID,
	username: 'test-admin',
	passwordHash: 'test-password-hash',
}

const adminContext = {
	id: ADMIN_ID,
	username: 'test-admin',
}

describe('Admin authentication middleware', () => {
	const findSessionByTokenHash = vi.fn()
	const findAdminById = vi.fn()
	const deleteSession = vi.fn()
	const handler = vi.fn<RequestHandler>()

	let storage: AdminStorageAdapter

	function createClient(cookies?: Record<string, unknown>, middleware?: RequestHandler) {
		const app = createTestApp()

		app.use((req, _res, next) => {
			req.cookies = cookies
			next()
		})

		if (middleware) {
			app.use(middleware)
		}

		app.get('/protected', createAdminAuthMiddleware(storage), handler)
		app.use(defaultErrorHandler)

		return createTestClient(app)
	}

	beforeEach(() => {
		vi.resetAllMocks()

		findSessionByTokenHash.mockResolvedValue({
			id: SESSION_ID,
			adminId: ADMIN_ID,
			tokenHash: hashToken(TOKEN),
			expiresAt: new Date(Date.now() + 60_000),
		})

		findAdminById.mockResolvedValue(admin)
		deleteSession.mockResolvedValue(undefined)

		handler.mockImplementation((req, res) => {
			res.json({
				success: true,
				data: req.nebula,
			})
		})

		storage = {
			findSessionByTokenHash,
			findAdminById,
			deleteSession,
		} as unknown as AdminStorageAdapter
	})

	afterEach(() => {
		vi.restoreAllMocks()
	})

	describe('cookie validation', () => {
		it('should reject requests without cookies', async () => {
			const client = createClient()

			const response = await client.get('/protected')

			expectErrorResponse(
				response,
				401,
				NebulaExpressErrorCode.AUTHENTICATION_REQUIRED,
				'Authentication required.',
			)

			expect(findSessionByTokenHash).not.toHaveBeenCalled()
			expect(findAdminById).not.toHaveBeenCalled()
			expect(handler).not.toHaveBeenCalled()
		})

		it.each([
			['missing', undefined],
			['empty', ''],
			['numeric', 123],
			['boolean', true],
			['null', null],
			['object', {}],
			['array', []],
		])('should reject a %s session cookie', async (_description, token) => {
			const client = createClient({
				[COOKIE_NAME]: token,
			})

			const response = await client.get('/protected')

			expectErrorResponse(
				response,
				401,
				NebulaExpressErrorCode.AUTHENTICATION_REQUIRED,
				'Authentication required.',
			)

			expect(findSessionByTokenHash).not.toHaveBeenCalled()
			expect(handler).not.toHaveBeenCalled()
		})
	})

	describe('session validation', () => {
		it('should look up the session using the hashed token', async () => {
			const client = createClient({
				[COOKIE_NAME]: TOKEN,
			})

			const response = await client.get('/protected')

			expect(response.status).toBe(200)

			expect(findSessionByTokenHash).toHaveBeenCalledExactlyOnceWith(hashToken(TOKEN))
			expect(findSessionByTokenHash).not.toHaveBeenCalledWith(TOKEN)
		})

		it('should reject an invalid or expired session', async () => {
			findSessionByTokenHash.mockResolvedValueOnce(null)

			const client = createClient({
				[COOKIE_NAME]: TOKEN,
			})

			const response = await client.get('/protected')

			expectErrorResponse(
				response,
				401,
				NebulaExpressErrorCode.AUTHENTICATION_REQUIRED,
				'Invalid or expired session.',
			)

			expect(findAdminById).not.toHaveBeenCalled()
			expect(deleteSession).not.toHaveBeenCalled()
			expect(handler).not.toHaveBeenCalled()

			const cookies = response.headers['set-cookie'] as unknown as string[]

			expect(cookies).toEqual(expect.arrayContaining([expect.stringContaining(`${COOKIE_NAME}=;`)]))
		})
	})

	describe('admin validation', () => {
		it('should look up the admin associated with the session', async () => {
			const client = createClient({
				[COOKIE_NAME]: TOKEN,
			})

			const response = await client.get('/protected')

			expect(response.status).toBe(200)
			expect(findAdminById).toHaveBeenCalledExactlyOnceWith(ADMIN_ID)
		})

		it('should reject sessions belonging to nonexistent admins', async () => {
			findAdminById.mockResolvedValueOnce(null)

			const client = createClient({
				[COOKIE_NAME]: TOKEN,
			})

			const response = await client.get('/protected')

			expectErrorResponse(
				response,
				401,
				NebulaExpressErrorCode.AUTHENTICATION_REQUIRED,
				'Admin account is unavailable.',
			)

			expect(deleteSession).toHaveBeenCalledExactlyOnceWith(SESSION_ID)
			expect(handler).not.toHaveBeenCalled()

			const cookies = response.headers['set-cookie'] as unknown as string[]

			expect(cookies).toEqual(expect.arrayContaining([expect.stringContaining(`${COOKIE_NAME}=;`)]))
		})

		it('should reject sessions belonging to disabled admins', async () => {
			findAdminById.mockResolvedValueOnce({
				...admin,
				disabledAt: new Date(),
			})

			const client = createClient({
				[COOKIE_NAME]: TOKEN,
			})

			const response = await client.get('/protected')

			expectErrorResponse(
				response,
				401,
				NebulaExpressErrorCode.AUTHENTICATION_REQUIRED,
				'Admin account is unavailable.',
			)

			expect(deleteSession).toHaveBeenCalledExactlyOnceWith(SESSION_ID)
			expect(handler).not.toHaveBeenCalled()

			const cookies = response.headers['set-cookie'] as unknown as string[]

			expect(cookies).toEqual(expect.arrayContaining([expect.stringContaining(`${COOKIE_NAME}=;`)]))
		})
	})

	describe('successful authentication', () => {
		it('should allow requests with a valid admin session', async () => {
			const client = createClient({
				[COOKIE_NAME]: TOKEN,
			})

			const response = await client.get('/protected')

			expect(response.status).toBe(200)
			expect(handler).toHaveBeenCalledTimes(1)
			expect(deleteSession).not.toHaveBeenCalled()
			expect(response.headers['set-cookie']).toBeUndefined()
		})

		it('should populate the Nebula admin context', async () => {
			const client = createClient({
				[COOKIE_NAME]: TOKEN,
			})

			const response = await client.get('/protected')

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				data: {
					admin: adminContext,
				},
			})
		})

		it('should not expose the admin password hash', async () => {
			const client = createClient({
				[COOKIE_NAME]: TOKEN,
			})

			const response = await client.get('/protected')

			expect(response.status).toBe(200)
			expect(response.body.data.admin).not.toHaveProperty('passwordHash')
			expect(JSON.stringify(response.body)).not.toContain(admin.passwordHash)
		})

		it('should preserve existing Nebula context', async () => {
			const client = createClient(
				{
					[COOKIE_NAME]: TOKEN,
				},
				(req, _res, next) => {
					req.nebula = {}

					Object.assign(req.nebula, {
						existingContext: 'test-context',
					})

					next()
				},
			)

			const response = await client.get('/protected')

			expect(response.status).toBe(200)
			expect(response.body.data).toEqual({
				existingContext: 'test-context',
				admin: adminContext,
			})
		})
	})

	describe('error handling', () => {
		it('should forward session lookup errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			findSessionByTokenHash.mockRejectedValueOnce(new Error('Session lookup failed'))

			const client = createClient({
				[COOKIE_NAME]: TOKEN,
			})

			const response = await client.get('/protected')

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)

			expect(findAdminById).not.toHaveBeenCalled()
			expect(handler).not.toHaveBeenCalled()
		})

		it('should forward admin lookup errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			findAdminById.mockRejectedValueOnce(new Error('Admin lookup failed'))

			const client = createClient({
				[COOKIE_NAME]: TOKEN,
			})

			const response = await client.get('/protected')

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)

			expect(deleteSession).not.toHaveBeenCalled()
			expect(handler).not.toHaveBeenCalled()
		})

		it('should forward session deletion errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			findAdminById.mockResolvedValueOnce(null)
			deleteSession.mockRejectedValueOnce(new Error('Session deletion failed'))

			const client = createClient({
				[COOKIE_NAME]: TOKEN,
			})

			const response = await client.get('/protected')

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)

			expect(deleteSession).toHaveBeenCalledExactlyOnceWith(SESSION_ID)
			expect(handler).not.toHaveBeenCalled()
		})
	})
})
