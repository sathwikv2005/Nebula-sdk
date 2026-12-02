import type { RequestHandler } from 'express'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createAuthDeviceMiddleware } from '../../src/api/authDevice.js'
import { defaultErrorHandler } from '../../src/middleware/error-handler.js'
import { NebulaExpressError } from '../../src/errors/expressError.js'
import { NebulaExpressErrorCode } from '../../src/errors/errorCode.js'
import type { ExpressLogger } from '../../src/logger/expressLogger.js'

import { createTestApp, createTestClient } from '../fixtures/app.js'
import { expectErrorResponse } from '../fixtures/assertions.js'

const TOKEN = 'test-session-token'
const SESSION_ID = 'session-123'
const DEVICE_ID = 'device-123'
const APPLICATION_ID = 'application-123'
const TOKEN_HEADER = 'X-Nebula-Token'

const session = {
	id: SESSION_ID,
	deviceId: DEVICE_ID,
	applicationId: APPLICATION_ID,
	createdAt: 1_700_000_000_000,
	expiresAt: 1_700_000_900_000,
}

const device = {
	id: DEVICE_ID,
	applicationId: APPLICATION_ID,
	publicKey: 'test-public-key',
	algorithm: 'Ed25519',
	info: {},
	status: 'active',
	createdAt: 1_700_000_000_000,
	lastAuthenticatedAt: null,
}

const sessionData = {
	session,
	device,
}

describe('Device authentication middleware', () => {
	const validateSession = vi.fn()
	const writeLogger = vi.fn()
	const handler = vi.fn<RequestHandler>()

	let logger: ExpressLogger

	function createClient(logger?: ExpressLogger, middleware?: RequestHandler) {
		const app = createTestApp()

		if (middleware) {
			app.use(middleware)
		}

		app.all('/protected', createAuthDeviceMiddleware(validateSession, logger), handler)
		app.use(defaultErrorHandler)

		return createTestClient(app)
	}

	beforeEach(() => {
		vi.resetAllMocks()

		validateSession.mockResolvedValue(sessionData)
		writeLogger.mockResolvedValue(undefined)

		logger = {
			write: writeLogger,
		} as unknown as ExpressLogger

		handler.mockImplementation((req, res) => {
			res.json({
				success: true,
				data: req.nebula,
			})
		})
	})

	afterEach(() => {
		vi.restoreAllMocks()
	})

	describe('token validation', () => {
		it('should reject requests without an authentication token', async () => {
			const client = createClient(logger)

			const response = await client.get('/protected')

			expectErrorResponse(
				response,
				401,
				NebulaExpressErrorCode.AUTHENTICATION_REQUIRED,
				'Authentication required.',
			)

			expect(validateSession).not.toHaveBeenCalled()
			expect(writeLogger).not.toHaveBeenCalled()
			expect(handler).not.toHaveBeenCalled()
		})

		it('should reject requests with an empty authentication token', async () => {
			const client = createClient(logger)

			const response = await client.get('/protected').set(TOKEN_HEADER, '')

			expectErrorResponse(
				response,
				401,
				NebulaExpressErrorCode.AUTHENTICATION_REQUIRED,
				'Authentication required.',
			)

			expect(validateSession).not.toHaveBeenCalled()
			expect(writeLogger).not.toHaveBeenCalled()
			expect(handler).not.toHaveBeenCalled()
		})

		it('should not accept tokens from the Authorization header', async () => {
			const client = createClient(logger)

			const response = await client.get('/protected').set('Authorization', `Bearer ${TOKEN}`)

			expectErrorResponse(
				response,
				401,
				NebulaExpressErrorCode.AUTHENTICATION_REQUIRED,
				'Authentication required.',
			)

			expect(validateSession).not.toHaveBeenCalled()
			expect(handler).not.toHaveBeenCalled()
		})

		it('should forward the exact token to the session validator', async () => {
			const client = createClient(logger)

			const response = await client.get('/protected').set(TOKEN_HEADER, TOKEN)

			expect(response.status).toBe(200)
			expect(validateSession).toHaveBeenCalledExactlyOnceWith(TOKEN)
		})

		it('should accept case-insensitive authentication headers', async () => {
			const client = createClient(logger)

			const response = await client.get('/protected').set('x-nebula-token', TOKEN)

			expect(response.status).toBe(200)
			expect(validateSession).toHaveBeenCalledExactlyOnceWith(TOKEN)
		})
	})

	describe('successful authentication', () => {
		it('should allow requests with a valid session token', async () => {
			const client = createClient(logger)

			const response = await client.get('/protected').set(TOKEN_HEADER, TOKEN)

			expect(response.status).toBe(200)
			expect(handler).toHaveBeenCalledTimes(1)
		})

		it('should populate the Nebula session context', async () => {
			const client = createClient(logger)

			const response = await client.get('/protected').set(TOKEN_HEADER, TOKEN)

			expect(response.status).toBe(200)
			expect(response.body.data.session).toEqual(session)
		})

		it('should populate the Nebula device context', async () => {
			const client = createClient(logger)

			const response = await client.get('/protected').set(TOKEN_HEADER, TOKEN)

			expect(response.status).toBe(200)
			expect(response.body.data.device).toEqual(device)
		})

		it('should populate the complete Nebula context', async () => {
			const client = createClient(logger)

			const response = await client.get('/protected').set(TOKEN_HEADER, TOKEN)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				data: {
					session,
					device,
				},
			})
		})

		it('should preserve existing Nebula context', async () => {
			const client = createClient(logger, (req, _res, next) => {
				req.nebula = {}

				Object.assign(req.nebula, {
					existingContext: 'test-context',
				})

				next()
			})

			const response = await client.get('/protected').set(TOKEN_HEADER, TOKEN)

			expect(response.status).toBe(200)
			expect(response.body.data).toEqual({
				existingContext: 'test-context',
				session,
				device,
			})
		})

		it('should authenticate requests without a configured logger', async () => {
			const client = createClient()

			const response = await client.get('/protected').set(TOKEN_HEADER, TOKEN)

			expect(response.status).toBe(200)
			expect(response.body.data).toEqual(sessionData)

			expect(validateSession).toHaveBeenCalledExactlyOnceWith(TOKEN)
			expect(handler).toHaveBeenCalledTimes(1)
			expect(writeLogger).not.toHaveBeenCalled()
		})
	})

	describe('logging', () => {
		it('should log successful authentication', async () => {
			const client = createClient(logger)

			const response = await client.get('/protected').set(TOKEN_HEADER, TOKEN)

			expect(response.status).toBe(200)

			expect(writeLogger).toHaveBeenCalledExactlyOnceWith({
				level: 'debug',
				service: 'express',
				event: 'request.authenticated',
				message: 'A request was successfully authenticated.',
				metadata: {
					method: 'GET',
					route: '/protected',
					ip: expect.any(String),
					deviceId: DEVICE_ID,
					applicationId: APPLICATION_ID,
					sessionId: SESSION_ID,
				},
			})
		})

		it('should include the HTTP method and original URL in log metadata', async () => {
			const client = createClient(logger)

			const response = await client.post('/protected?test=value').set(TOKEN_HEADER, TOKEN)

			expect(response.status).toBe(200)

			expect(writeLogger).toHaveBeenCalledExactlyOnceWith(
				expect.objectContaining({
					metadata: expect.objectContaining({
						method: 'POST',
						route: '/protected?test=value',
					}),
				}),
			)
		})

		it('should not include the authentication token in logs', async () => {
			const client = createClient(logger)

			const response = await client.get('/protected').set(TOKEN_HEADER, TOKEN)

			expect(response.status).toBe(200)
			expect(writeLogger).toHaveBeenCalledTimes(1)
			expect(JSON.stringify(writeLogger.mock.calls)).not.toContain(TOKEN)
		})

		it('should not log successful authentication when validation fails', async () => {
			validateSession.mockRejectedValueOnce(
				new NebulaExpressError('Invalid session.', NebulaExpressErrorCode.AUTHENTICATION_REQUIRED),
			)

			const client = createClient(logger)

			const response = await client.get('/protected').set(TOKEN_HEADER, TOKEN)

			expect(response.status).toBe(401)
			expect(writeLogger).not.toHaveBeenCalled()
			expect(handler).not.toHaveBeenCalled()
		})
	})

	describe('error handling', () => {
		it('should forward authentication errors to the error handler', async () => {
			validateSession.mockRejectedValueOnce(
				new NebulaExpressError(
					'Invalid or expired session.',
					NebulaExpressErrorCode.AUTHENTICATION_REQUIRED,
				),
			)

			const client = createClient(logger)

			const response = await client.get('/protected').set(TOKEN_HEADER, TOKEN)

			expectErrorResponse(
				response,
				401,
				NebulaExpressErrorCode.AUTHENTICATION_REQUIRED,
				'Invalid or expired session.',
			)

			expect(validateSession).toHaveBeenCalledExactlyOnceWith(TOKEN)
			expect(writeLogger).not.toHaveBeenCalled()
			expect(handler).not.toHaveBeenCalled()
		})

		it('should forward unexpected validation errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			validateSession.mockRejectedValueOnce(new Error('Session validation failed'))

			const client = createClient(logger)

			const response = await client.get('/protected').set(TOKEN_HEADER, TOKEN)

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)

			expect(writeLogger).not.toHaveBeenCalled()
			expect(handler).not.toHaveBeenCalled()
		})

		it('should forward logger errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			writeLogger.mockRejectedValueOnce(new Error('Logger failed'))

			const client = createClient(logger)

			const response = await client.get('/protected').set(TOKEN_HEADER, TOKEN)

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)

			expect(validateSession).toHaveBeenCalledExactlyOnceWith(TOKEN)
			expect(writeLogger).toHaveBeenCalledTimes(1)
			expect(handler).not.toHaveBeenCalled()
		})
	})
})
