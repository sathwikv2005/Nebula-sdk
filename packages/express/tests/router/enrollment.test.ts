import type { Nebula as CoreNebula } from '@nebula-sdk/core'
import type { RequestHandler } from 'express'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createEnrollmentRouter } from '../../src/router/enrollment.js'
import { defaultErrorHandler } from '../../src/middleware/error-handler.js'
import { NebulaExpressErrorCode } from '../../src/errors/errorCode.js'

import { createTestApp, createTestClient } from '../fixtures/app.js'
import { expectErrorResponse } from '../fixtures/assertions.js'

const ROUTE_PREFIX = '/_nebula/enrollment'
const DEVICE_ID = 'device-123'
const REQUEST_ID = 'request-123'
const APPLICATION_ID = 'application-123'
const ENROLLMENT_CODE = '123456'
const PUBLIC_KEY = 'test-public-key'

const device = {
	id: DEVICE_ID,
	applicationId: APPLICATION_ID,
	publicKey: PUBLIC_KEY,
	algorithm: 'Ed25519',
	info: {},
	status: 'active',
	createdAt: 1_700_000_000_000,
	lastAuthenticatedAt: null,
}

const enrollmentRequest = {
	id: REQUEST_ID,
	deviceId: DEVICE_ID,
	publicKey: PUBLIC_KEY,
	info: {},
	createdAt: 1_700_000_000_000,
}

const requestPayload = {
	code: ENROLLMENT_CODE,
	publicKey: PUBLIC_KEY,
	info: {},
}

const approvalPayload = {
	applicationId: APPLICATION_ID,
	code: ENROLLMENT_CODE,
}

describe('Enrollment router', () => {
	const requestEnrollment = vi.fn()
	const enable = vi.fn()
	const disable = vi.fn()
	const enrollmentWindow = vi.fn()
	const getRequests = vi.fn()
	const approve = vi.fn()

	const adminAuth = vi.fn<RequestHandler>()

	let client: ReturnType<typeof createTestClient>
	let expiresAt: number

	beforeEach(() => {
		vi.resetAllMocks()

		expiresAt = Date.now() + 300_000

		requestEnrollment.mockResolvedValue(DEVICE_ID)

		enable.mockResolvedValue({
			code: ENROLLMENT_CODE,
			expiresAt,
		})

		disable.mockResolvedValue(undefined)
		enrollmentWindow.mockResolvedValue({ expiresAt })
		getRequests.mockResolvedValue([enrollmentRequest])
		approve.mockResolvedValue(device)

		adminAuth.mockImplementation((_req, _res, next) => next())

		const core = {
			enrollment: {
				request: requestEnrollment,
				enable,
				disable,
				enrollmentWindow,
				getRequests,
				approve,
			},
		} as unknown as CoreNebula

		const app = createTestApp()

		app.use('/_nebula', createEnrollmentRouter(core, adminAuth))
		app.use(defaultErrorHandler)

		client = createTestClient(app)
	})

	afterEach(() => {
		vi.restoreAllMocks()
	})

	describe('POST /request', () => {
		it('should submit an enrollment request', async () => {
			const response = await client.post(`${ROUTE_PREFIX}/request`).send(requestPayload)

			expect(response.status).toBe(202)
			expect(response.body).toEqual({
				success: true,
				message: 'Enrollment request submitted',
				data: {
					deviceId: DEVICE_ID,
				},
			})

			expect(requestEnrollment).toHaveBeenCalledExactlyOnceWith({
				code: ENROLLMENT_CODE,
				publicKey: PUBLIC_KEY,
				info: {
					name: 'Unknown',
					os: 'Unknown',
					osVersion: 'Unknown',
					platform: 'Unknown',
					appVersion: 'Not specified',
				},
			})
		})

		it('should not require admin authentication', async () => {
			adminAuth.mockImplementation((_req, res) => {
				res.sendStatus(401)
			})

			const response = await client.post(`${ROUTE_PREFIX}/request`).send(requestPayload)

			expect(response.status).toBe(202)
			expect(adminAuth).not.toHaveBeenCalled()
			expect(requestEnrollment).toHaveBeenCalledTimes(1)
		})

		it('should forward enrollment request errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			requestEnrollment.mockRejectedValueOnce(new Error('Enrollment request failed'))

			const response = await client.post(`${ROUTE_PREFIX}/request`).send(requestPayload)

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)
		})
	})

	describe('POST /enable', () => {
		it('should enable the enrollment window', async () => {
			const response = await client.post(`${ROUTE_PREFIX}/enable`)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				data: {
					code: ENROLLMENT_CODE,
					expiresAt,
				},
			})

			expect(enable).toHaveBeenCalledExactlyOnceWith()
			expect(adminAuth).toHaveBeenCalledTimes(1)
		})

		it('should forward enrollment enable errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			enable.mockRejectedValueOnce(new Error('Failed to enable enrollment'))

			const response = await client.post(`${ROUTE_PREFIX}/enable`)

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)
		})
	})

	describe('POST /disable', () => {
		it('should disable the enrollment window', async () => {
			const response = await client.post(`${ROUTE_PREFIX}/disable`)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				message: 'Device enrollment disabled',
			})

			expect(disable).toHaveBeenCalledExactlyOnceWith()
			expect(adminAuth).toHaveBeenCalledTimes(1)
		})

		it('should forward enrollment disable errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			disable.mockRejectedValueOnce(new Error('Failed to disable enrollment'))

			const response = await client.post(`${ROUTE_PREFIX}/disable`)

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)
		})
	})

	describe('GET /window', () => {
		it('should return an active enrollment window', async () => {
			const response = await client.get(`${ROUTE_PREFIX}/window`)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				data: {
					enabled: true,
					expiresAt,
				},
			})

			expect(enrollmentWindow).toHaveBeenCalledExactlyOnceWith()
			expect(adminAuth).toHaveBeenCalledTimes(1)
		})

		it('should return a disabled window when no enrollment window exists', async () => {
			enrollmentWindow.mockResolvedValueOnce(null)

			const response = await client.get(`${ROUTE_PREFIX}/window`)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				data: {
					enabled: false,
					expiresAt: null,
				},
			})
		})

		it('should return a disabled window when enrollment has expired', async () => {
			const expiredAt = Date.now() - 60_000

			enrollmentWindow.mockResolvedValueOnce({
				expiresAt: expiredAt,
			})

			const response = await client.get(`${ROUTE_PREFIX}/window`)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				data: {
					enabled: false,
					expiresAt: expiredAt,
				},
			})
		})

		it('should return a disabled window when the expiration time equals the current time', async () => {
			const now = Date.now()

			vi.spyOn(Date, 'now').mockReturnValue(now)

			enrollmentWindow.mockResolvedValueOnce({
				expiresAt: now,
			})

			const response = await client.get(`${ROUTE_PREFIX}/window`)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				data: {
					enabled: false,
					expiresAt: now,
				},
			})
		})

		it('should forward enrollment window errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			enrollmentWindow.mockRejectedValueOnce(new Error('Failed to retrieve enrollment window'))

			const response = await client.get(`${ROUTE_PREFIX}/window`)

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)
		})
	})

	describe('GET /requests', () => {
		it('should return all pending enrollment requests', async () => {
			const response = await client.get(`${ROUTE_PREFIX}/requests`)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				data: [enrollmentRequest],
			})

			expect(getRequests).toHaveBeenCalledExactlyOnceWith()
			expect(adminAuth).toHaveBeenCalledTimes(1)
		})

		it('should return an empty array when no enrollment requests exist', async () => {
			getRequests.mockResolvedValueOnce([])

			const response = await client.get(`${ROUTE_PREFIX}/requests`)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				data: [],
			})

			expect(getRequests).toHaveBeenCalledExactlyOnceWith()
		})

		it('should forward enrollment retrieval errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			getRequests.mockRejectedValueOnce(new Error('Failed to retrieve enrollment requests'))

			const response = await client.get(`${ROUTE_PREFIX}/requests`)

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)
		})
	})

	describe('POST /requests/:requestId/approve', () => {
		const approvalRoute = `${ROUTE_PREFIX}/requests/${REQUEST_ID}/approve`

		it('should approve an enrollment request', async () => {
			const response = await client.post(approvalRoute).send(approvalPayload)

			expect(response.status).toBe(201)
			expect(response.body).toEqual({
				success: true,
				data: device,
			})

			expect(approve).toHaveBeenCalledExactlyOnceWith(REQUEST_ID, APPLICATION_ID, ENROLLMENT_CODE)

			expect(adminAuth).toHaveBeenCalledTimes(1)
		})

		it('should trim the request ID, application ID and enrollment code', async () => {
			const requestId = encodeURIComponent(`  ${REQUEST_ID}  `)

			const response = await client.post(`${ROUTE_PREFIX}/requests/${requestId}/approve`).send({
				applicationId: `  ${APPLICATION_ID}  `,
				code: `  ${ENROLLMENT_CODE}  `,
			})

			expect(response.status).toBe(201)

			expect(approve).toHaveBeenCalledExactlyOnceWith(REQUEST_ID, APPLICATION_ID, ENROLLMENT_CODE)
		})

		it('should reject a whitespace-only request ID', async () => {
			const requestId = encodeURIComponent('   ')

			const response = await client
				.post(`${ROUTE_PREFIX}/requests/${requestId}/approve`)
				.send(approvalPayload)

			expectErrorResponse(response, 400, 'INVALID_REQUESTID', 'A valid requestId is required')

			expect(approve).not.toHaveBeenCalled()
		})

		it('should return 404 when the request ID is missing', async () => {
			const response = await client.post(`${ROUTE_PREFIX}/requests/approve`).send(approvalPayload)

			expect(response.status).toBe(404)
			expect(approve).not.toHaveBeenCalled()
		})

		it.each([
			['missing', undefined],
			['empty', ''],
			['whitespace-only', '   '],
			['numeric', 123],
			['boolean', true],
			['null', null],
			['object', {}],
			['array', []],
		])('should reject a %s application ID', async (_description, applicationId) => {
			const response = await client.post(approvalRoute).send({
				applicationId,
				code: ENROLLMENT_CODE,
			})

			expectErrorResponse(
				response,
				400,
				'INVALID_APPLICATIONID',
				'A valid applicationId is required',
			)

			expect(approve).not.toHaveBeenCalled()
		})

		it.each([
			['missing', undefined],
			['empty', ''],
			['whitespace-only', '   '],
			['numeric', 123456],
			['boolean', true],
			['null', null],
			['object', {}],
			['array', []],
		])('should reject a %s enrollment code', async (_description, code) => {
			const response = await client.post(approvalRoute).send({
				applicationId: APPLICATION_ID,
				code,
			})

			expectErrorResponse(response, 400, 'INVALID_CODE', 'A valid code is required')

			expect(approve).not.toHaveBeenCalled()
		})

		it('should reject requests when both application ID and code are missing', async () => {
			const response = await client.post(approvalRoute).send({})

			expectErrorResponse(
				response,
				400,
				'INVALID_APPLICATIONID',
				'A valid applicationId is required',
			)

			expect(approve).not.toHaveBeenCalled()
		})

		it('should reject requests without a body', async () => {
			const response = await client.post(approvalRoute)

			expectErrorResponse(
				response,
				400,
				'INVALID_APPLICATIONID',
				'A valid applicationId is required',
			)

			expect(approve).not.toHaveBeenCalled()
		})

		it('should forward enrollment approval errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			approve.mockRejectedValueOnce(new Error('Enrollment approval failed'))

			const response = await client.post(approvalRoute).send(approvalPayload)

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)
		})
	})

	describe('admin authentication', () => {
		beforeEach(() => {
			adminAuth.mockImplementation((_req, res) => {
				res.sendStatus(401)
			})
		})

		it('should reject unauthorized enrollment enable requests', async () => {
			const response = await client.post(`${ROUTE_PREFIX}/enable`)

			expect(response.status).toBe(401)
			expect(adminAuth).toHaveBeenCalledTimes(1)
			expect(enable).not.toHaveBeenCalled()
		})

		it('should reject unauthorized enrollment disable requests', async () => {
			const response = await client.post(`${ROUTE_PREFIX}/disable`)

			expect(response.status).toBe(401)
			expect(adminAuth).toHaveBeenCalledTimes(1)
			expect(disable).not.toHaveBeenCalled()
		})

		it('should reject unauthorized enrollment window requests', async () => {
			const response = await client.get(`${ROUTE_PREFIX}/window`)

			expect(response.status).toBe(401)
			expect(adminAuth).toHaveBeenCalledTimes(1)
			expect(enrollmentWindow).not.toHaveBeenCalled()
		})

		it('should reject unauthorized enrollment request retrieval', async () => {
			const response = await client.get(`${ROUTE_PREFIX}/requests`)

			expect(response.status).toBe(401)
			expect(adminAuth).toHaveBeenCalledTimes(1)
			expect(getRequests).not.toHaveBeenCalled()
		})

		it('should reject unauthorized enrollment approvals', async () => {
			const response = await client
				.post(`${ROUTE_PREFIX}/requests/${REQUEST_ID}/approve`)
				.send(approvalPayload)

			expect(response.status).toBe(401)
			expect(adminAuth).toHaveBeenCalledTimes(1)
			expect(approve).not.toHaveBeenCalled()
		})
	})

	describe('rate limiting', () => {
		it('should allow up to 5 enrollment requests per minute', async () => {
			for (let i = 0; i < 5; i++) {
				const response = await client.post(`${ROUTE_PREFIX}/request`).send(requestPayload)

				expect(response.status).toBe(202)
			}

			expect(requestEnrollment).toHaveBeenCalledTimes(5)
		})

		it('should reject the 6th enrollment request', async () => {
			for (let i = 0; i < 5; i++) {
				const response = await client.post(`${ROUTE_PREFIX}/request`).send(requestPayload)

				expect(response.status).toBe(202)
			}

			const response = await client.post(`${ROUTE_PREFIX}/request`).send(requestPayload)

			expectErrorResponse(
				response,
				429,
				'TOO_MANY_REQUESTS',
				'Too many enrollment attempts. Please try again later.',
			)

			expect(requestEnrollment).toHaveBeenCalledTimes(5)
			expect(response.headers['retry-after']).toBeDefined()
		})

		it('should not apply the enrollment rate limit to admin routes', async () => {
			for (let i = 0; i < 5; i++) {
				await client.post(`${ROUTE_PREFIX}/request`).send(requestPayload)
			}

			const limitedResponse = await client.post(`${ROUTE_PREFIX}/request`).send(requestPayload)

			expect(limitedResponse.status).toBe(429)

			const enableResponse = await client.post(`${ROUTE_PREFIX}/enable`)
			const disableResponse = await client.post(`${ROUTE_PREFIX}/disable`)
			const windowResponse = await client.get(`${ROUTE_PREFIX}/window`)
			const requestsResponse = await client.get(`${ROUTE_PREFIX}/requests`)

			const approveResponse = await client
				.post(`${ROUTE_PREFIX}/requests/${REQUEST_ID}/approve`)
				.send(approvalPayload)

			expect(enableResponse.status).toBe(200)
			expect(disableResponse.status).toBe(200)
			expect(windowResponse.status).toBe(200)
			expect(requestsResponse.status).toBe(200)
			expect(approveResponse.status).toBe(201)
		})
	})
})
