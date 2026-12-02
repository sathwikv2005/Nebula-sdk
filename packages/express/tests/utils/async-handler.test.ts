import { afterEach, describe, expect, it, vi } from 'vitest'

import { asyncHandler } from '../../src/utils/async-handler.js'
import { defaultErrorHandler } from '../../src/middleware/error-handler.js'
import { NebulaExpressError } from '../../src/errors/expressError.js'
import { NebulaExpressErrorCode } from '../../src/errors/errorCode.js'

import { createTestApp, createTestClient } from '../fixtures/app.js'
import { expectErrorResponse } from '../fixtures/assertions.js'

describe('asyncHandler', () => {
	afterEach(() => {
		vi.restoreAllMocks()
	})

	it('should execute an asynchronous route handler', async () => {
		const app = createTestApp()

		const handler = vi.fn(async (_req, res) => {
			res.json({
				success: true,
			})
		})

		app.get('/test', asyncHandler(handler))
		app.use(defaultErrorHandler)

		const response = await createTestClient(app).get('/test')

		expect(response.status).toBe(200)
		expect(response.body).toEqual({
			success: true,
		})

		expect(handler).toHaveBeenCalledTimes(1)
	})

	it('should wait for asynchronous operations to complete', async () => {
		const app = createTestApp()

		app.get(
			'/test',
			asyncHandler(async (_req, res) => {
				const result = await Promise.resolve('test-result')

				res.json({
					success: true,
					data: result,
				})
			}),
		)

		const response = await createTestClient(app).get('/test')

		expect(response.status).toBe(200)
		expect(response.body).toEqual({
			success: true,
			data: 'test-result',
		})
	})

	it('should forward the request and response objects to the handler', async () => {
		const app = createTestApp()

		app.post(
			'/test/:id',
			asyncHandler(async (req, res) => {
				res.status(201).json({
					id: req.params.id,
					body: req.body,
					query: req.query,
				})
			}),
		)

		const response = await createTestClient(app).post('/test/test-123?active=true').send({
			name: 'Test',
		})

		expect(response.status).toBe(201)
		expect(response.body).toEqual({
			id: 'test-123',
			body: {
				name: 'Test',
			},
			query: {
				active: 'true',
			},
		})
	})

	it('should allow the handler to call next', async () => {
		const app = createTestApp()

		app.get(
			'/test',
			asyncHandler(async (_req, _res, next) => {
				next()
			}),
			(_req, res) => {
				res.json({
					success: true,
				})
			},
		)

		const response = await createTestClient(app).get('/test')

		expect(response.status).toBe(200)
		expect(response.body).toEqual({
			success: true,
		})
	})

	it('should forward NebulaExpressError instances to the error handler', async () => {
		const app = createTestApp()

		app.get(
			'/test',
			asyncHandler(async () => {
				throw new NebulaExpressError('Invalid request.', NebulaExpressErrorCode.INVALID_REQUEST)
			}),
		)

		app.use(defaultErrorHandler)

		const response = await createTestClient(app).get('/test')

		expectErrorResponse(response, 400, NebulaExpressErrorCode.INVALID_REQUEST, 'Invalid request.')
	})

	it('should forward rejected promises to the error handler', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {})

		const app = createTestApp()

		app.get(
			'/test',
			asyncHandler(() => Promise.reject(new Error('Rejected promise'))),
		)

		app.use(defaultErrorHandler)

		const response = await createTestClient(app).get('/test')

		expectErrorResponse(
			response,
			500,
			NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
			'An unexpected error occurred',
		)
	})

	it('should forward errors thrown after an asynchronous operation', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {})

		const app = createTestApp()

		app.get(
			'/test',
			asyncHandler(async () => {
				await Promise.resolve()

				throw new Error('Asynchronous operation failed')
			}),
		)

		app.use(defaultErrorHandler)

		const response = await createTestClient(app).get('/test')

		expectErrorResponse(
			response,
			500,
			NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
			'An unexpected error occurred',
		)
	})

	it('should forward errors explicitly passed to next', async () => {
		const app = createTestApp()

		app.get(
			'/test',
			asyncHandler(async (_req, _res, next) => {
				next(
					new NebulaExpressError(
						'Authentication required.',
						NebulaExpressErrorCode.AUTHENTICATION_REQUIRED,
					),
				)
			}),
		)

		app.use(defaultErrorHandler)

		const response = await createTestClient(app).get('/test')

		expectErrorResponse(
			response,
			401,
			NebulaExpressErrorCode.AUTHENTICATION_REQUIRED,
			'Authentication required.',
		)
	})

	it('should not execute subsequent route handlers when an error occurs', async () => {
		const app = createTestApp()
		const handler = vi.fn()

		app.get(
			'/test',
			asyncHandler(async () => {
				throw new NebulaExpressError('Invalid request.', NebulaExpressErrorCode.INVALID_REQUEST)
			}),
			handler,
		)

		app.use(defaultErrorHandler)

		const response = await createTestClient(app).get('/test')

		expect(response.status).toBe(400)
		expect(handler).not.toHaveBeenCalled()
	})
})
