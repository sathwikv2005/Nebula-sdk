import type { Nebula as CoreNebula } from '@nebula-sdk/core'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createAuthRouter } from '../../src/router/auth.js'
import { defaultErrorHandler } from '../../src/middleware/error-handler.js'
import { NebulaExpressErrorCode } from '../../src/errors/errorCode.js'

import { createTestApp, createTestClient } from '../fixtures/app.js'
import { expectErrorResponse } from '../fixtures/assertions.js'

const DEVICE_ID = 'device-123'
const CHALLENGE = 'test-challenge'
const SIGNATURE = 'test-signature'
const SESSION = {
	token: 'test-session-token',
	expiresAt: 1_700_000_900_000,
}
const ROUTE_PREFIX = '/_nebula/auth'

describe('Auth router', () => {
	const generateChallenge = vi.fn()
	const verifyChallenge = vi.fn()

	let client: ReturnType<typeof createTestClient>

	beforeEach(() => {
		generateChallenge.mockReset()
		verifyChallenge.mockReset()

		generateChallenge.mockResolvedValue(CHALLENGE)
		verifyChallenge.mockResolvedValue(SESSION)

		const core = {
			authentication: {
				generateChallenge,
				verifyChallenge,
			},
		} as unknown as CoreNebula

		const app = createTestApp()

		app.use(ROUTE_PREFIX, createAuthRouter(core))
		app.use(defaultErrorHandler)

		client = createTestClient(app)
	})

	describe('GET /challenge/:deviceId', () => {
		it('should generate a challenge for a valid device ID', async () => {
			const response = await client.get(`${ROUTE_PREFIX}/challenge/${DEVICE_ID}`)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				challenge: CHALLENGE,
			})

			expect(generateChallenge).toHaveBeenCalledExactlyOnceWith(DEVICE_ID)
		})

		it('should reject a device ID longer than 128 characters', async () => {
			const deviceId = 'a'.repeat(129)

			const response = await client.get(`${ROUTE_PREFIX}/challenge/${deviceId}`)

			expectErrorResponse(
				response,
				400,
				NebulaExpressErrorCode.INVALID_REQUEST,
				'Invalid device ID.',
			)

			expect(generateChallenge).not.toHaveBeenCalled()
		})

		it('should accept a device ID containing exactly 128 characters', async () => {
			const deviceId = 'a'.repeat(128)

			const response = await client.get(`${ROUTE_PREFIX}/challenge/${deviceId}`)

			expect(response.status).toBe(200)
			expect(generateChallenge).toHaveBeenCalledExactlyOnceWith(deviceId)
		})

		it('should accept a device ID containing one character', async () => {
			const response = await client.get(`${ROUTE_PREFIX}/challenge/a`)

			expect(response.status).toBe(200)
			expect(generateChallenge).toHaveBeenCalledExactlyOnceWith('a')
		})

		it('should return 404 when the device ID is missing', async () => {
			const response = await client.get(`${ROUTE_PREFIX}/challenge`)

			expect(response.status).toBe(404)
			expect(generateChallenge).not.toHaveBeenCalled()
		})

		it('should forward unexpected challenge generation errors to the error handler', async () => {
			generateChallenge.mockRejectedValueOnce(new Error('Challenge generation failed'))

			const response = await client.get(`${ROUTE_PREFIX}/challenge/${DEVICE_ID}`)

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)
		})
	})

	describe('POST /verify/:deviceId', () => {
		it('should verify a challenge and return a session', async () => {
			const response = await client.post(`${ROUTE_PREFIX}/verify/${DEVICE_ID}`).send({
				challenge: CHALLENGE,
				signature: SIGNATURE,
			})

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				session: SESSION,
			})

			expect(verifyChallenge).toHaveBeenCalledExactlyOnceWith(DEVICE_ID, CHALLENGE, SIGNATURE)
		})

		it('should reject a device ID longer than 128 characters', async () => {
			const deviceId = 'a'.repeat(129)

			const response = await client.post(`${ROUTE_PREFIX}/verify/${deviceId}`).send({
				challenge: CHALLENGE,
				signature: SIGNATURE,
			})

			expectErrorResponse(
				response,
				400,
				NebulaExpressErrorCode.INVALID_REQUEST,
				'Invalid device ID.',
			)

			expect(verifyChallenge).not.toHaveBeenCalled()
		})

		it('should accept a device ID containing exactly 128 characters', async () => {
			const deviceId = 'a'.repeat(128)

			const response = await client.post(`${ROUTE_PREFIX}/verify/${deviceId}`).send({
				challenge: CHALLENGE,
				signature: SIGNATURE,
			})

			expect(response.status).toBe(200)

			expect(verifyChallenge).toHaveBeenCalledExactlyOnceWith(deviceId, CHALLENGE, SIGNATURE)
		})

		it('should return 404 when the device ID is missing', async () => {
			const response = await client.post(`${ROUTE_PREFIX}/verify`).send({
				challenge: CHALLENGE,
				signature: SIGNATURE,
			})

			expect(response.status).toBe(404)
			expect(verifyChallenge).not.toHaveBeenCalled()
		})

		it('should reject requests without a body', async () => {
			const response = await client.post(`${ROUTE_PREFIX}/verify/${DEVICE_ID}`)

			expectErrorResponse(
				response,
				400,
				NebulaExpressErrorCode.INVALID_REQUEST,
				'Invalid request body.',
			)

			expect(verifyChallenge).not.toHaveBeenCalled()
		})

		it.each([
			['an empty object', {}],
			['an array', []],
			['a missing challenge', { signature: SIGNATURE }],
			['a missing signature', { challenge: CHALLENGE }],
			['an empty challenge', { challenge: '', signature: SIGNATURE }],
			['an empty signature', { challenge: CHALLENGE, signature: '' }],
			['a numeric challenge', { challenge: 123, signature: SIGNATURE }],
			['a numeric signature', { challenge: CHALLENGE, signature: 123 }],
			['a null challenge', { challenge: null, signature: SIGNATURE }],
			['a null signature', { challenge: CHALLENGE, signature: null }],
			['an object challenge', { challenge: {}, signature: SIGNATURE }],
			['an object signature', { challenge: CHALLENGE, signature: {} }],
			['an array challenge', { challenge: [], signature: SIGNATURE }],
			['an array signature', { challenge: CHALLENGE, signature: [] }],
		])('should reject a body containing %s', async (_description, body) => {
			const response = await client.post(`${ROUTE_PREFIX}/verify/${DEVICE_ID}`).send(body)

			expectErrorResponse(
				response,
				400,
				NebulaExpressErrorCode.INVALID_REQUEST,
				'Invalid request body.',
			)

			expect(verifyChallenge).not.toHaveBeenCalled()
		})

		it('should forward unexpected verification errors to the error handler', async () => {
			verifyChallenge.mockRejectedValueOnce(new Error('Challenge verification failed'))

			const response = await client.post(`${ROUTE_PREFIX}/verify/${DEVICE_ID}`).send({
				challenge: CHALLENGE,
				signature: SIGNATURE,
			})

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)
		})
	})

	describe('rate limiting', () => {
		it('should allow up to 10 challenge requests per minute', async () => {
			for (let i = 0; i < 10; i++) {
				const response = await client.get(`${ROUTE_PREFIX}/challenge/${DEVICE_ID}`)

				expect(response.status).toBe(200)
			}

			expect(generateChallenge).toHaveBeenCalledTimes(10)
		})

		it('should reject the 11th challenge request', async () => {
			for (let i = 0; i < 10; i++) {
				await client.get(`${ROUTE_PREFIX}/challenge/${DEVICE_ID}`)
			}

			const response = await client.get(`${ROUTE_PREFIX}/challenge/${DEVICE_ID}`)

			expectErrorResponse(
				response,
				429,
				'TOO_MANY_REQUESTS',
				'Too many challenge requests. Please try again later.',
			)

			expect(generateChallenge).toHaveBeenCalledTimes(10)
			expect(response.headers['retry-after']).toBeDefined()
		})

		it('should allow up to 5 verification requests per minute', async () => {
			for (let i = 0; i < 5; i++) {
				const response = await client.post(`${ROUTE_PREFIX}/verify/${DEVICE_ID}`).send({
					challenge: CHALLENGE,
					signature: SIGNATURE,
				})

				expect(response.status).toBe(200)
			}

			expect(verifyChallenge).toHaveBeenCalledTimes(5)
		})

		it('should reject the 6th verification request', async () => {
			for (let i = 0; i < 5; i++) {
				await client.post(`${ROUTE_PREFIX}/verify/${DEVICE_ID}`).send({
					challenge: CHALLENGE,
					signature: SIGNATURE,
				})
			}

			const response = await client.post(`${ROUTE_PREFIX}/verify/${DEVICE_ID}`).send({
				challenge: CHALLENGE,
				signature: SIGNATURE,
			})

			expectErrorResponse(
				response,
				429,
				'TOO_MANY_REQUESTS',
				'Too many authentication attempts. Please try again later.',
			)

			expect(verifyChallenge).toHaveBeenCalledTimes(5)
			expect(response.headers['retry-after']).toBeDefined()
		})

		it('should maintain independent challenge and verification rate limits', async () => {
			for (let i = 0; i < 10; i++) {
				await client.get(`${ROUTE_PREFIX}/challenge/${DEVICE_ID}`)
			}

			const challengeResponse = await client.get(`${ROUTE_PREFIX}/challenge/${DEVICE_ID}`)

			expect(challengeResponse.status).toBe(429)

			const verifyResponse = await client.post(`${ROUTE_PREFIX}/verify/${DEVICE_ID}`).send({
				challenge: CHALLENGE,
				signature: SIGNATURE,
			})

			expect(verifyResponse.status).toBe(200)
			expect(verifyChallenge).toHaveBeenCalledTimes(1)
		})

		it('should count invalid verification requests towards the rate limit', async () => {
			for (let i = 0; i < 5; i++) {
				const response = await client.post(`${ROUTE_PREFIX}/verify/${DEVICE_ID}`).send({})

				expect(response.status).toBe(400)
			}

			const response = await client.post(`${ROUTE_PREFIX}/verify/${DEVICE_ID}`).send({
				challenge: CHALLENGE,
				signature: SIGNATURE,
			})

			expect(response.status).toBe(429)
			expect(verifyChallenge).not.toHaveBeenCalled()
		})

		it('should enforce the challenge rate limit across different device IDs', async () => {
			for (let i = 0; i < 10; i++) {
				await client.get(`${ROUTE_PREFIX}/challenge/device-${i}`)
			}

			const response = await client.get(`${ROUTE_PREFIX}/challenge/another-device`)

			expect(response.status).toBe(429)
			expect(generateChallenge).toHaveBeenCalledTimes(10)
		})
	})
})
