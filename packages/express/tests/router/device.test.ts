import type { Nebula as CoreNebula } from '@nebula-sdk/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createDeviceRouter } from '../../src/router/device.js'
import { defaultErrorHandler } from '../../src/middleware/error-handler.js'
import { NebulaExpressErrorCode } from '../../src/errors/errorCode.js'

import { createTestApp, createTestClient } from '../fixtures/app.js'
import { expectErrorResponse } from '../fixtures/assertions.js'

const ROUTE_PREFIX = '/_nebula/device'
const DEVICE_ID = 'device-123'
const APPLICATION_ID = 'application-123'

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

const secondDevice = {
	...device,
	id: 'device-456',
}

describe('Device router', () => {
	const getAll = vi.fn()
	const get = vi.fn()
	const getDevices = vi.fn()
	const deleteDevice = vi.fn()
	const revokeDevice = vi.fn()
	const restoreDevice = vi.fn()

	let client: ReturnType<typeof createTestClient>

	beforeEach(() => {
		vi.resetAllMocks()

		getAll.mockResolvedValue([device, secondDevice])
		get.mockResolvedValue(device)
		getDevices.mockResolvedValue([device, secondDevice])
		deleteDevice.mockResolvedValue(undefined)
		revokeDevice.mockResolvedValue(undefined)
		restoreDevice.mockResolvedValue(undefined)

		const core = {
			device: {
				getAll,
				get,
				getDevices,
				deleteDevice,
				revokeDevice,
				restoreDevice,
			},
		} as unknown as CoreNebula

		const app = createTestApp()

		app.use(ROUTE_PREFIX, createDeviceRouter(core))
		app.use(defaultErrorHandler)

		client = createTestClient(app)
	})

	afterEach(() => {
		vi.restoreAllMocks()
	})

	describe('GET /', () => {
		it('should return all devices', async () => {
			const response = await client.get(ROUTE_PREFIX)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				data: [device, secondDevice],
			})

			expect(getAll).toHaveBeenCalledExactlyOnceWith()
		})

		it('should return an empty array when no devices exist', async () => {
			getAll.mockResolvedValueOnce([])

			const response = await client.get(ROUTE_PREFIX)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				data: [],
			})

			expect(getAll).toHaveBeenCalledExactlyOnceWith()
		})

		it('should forward device retrieval errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			getAll.mockRejectedValueOnce(new Error('Device retrieval failed'))

			const response = await client.get(ROUTE_PREFIX)

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)
		})
	})

	describe('GET /:id', () => {
		it('should return a device by ID', async () => {
			const response = await client.get(`${ROUTE_PREFIX}/${DEVICE_ID}`)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				data: device,
			})

			expect(get).toHaveBeenCalledExactlyOnceWith(DEVICE_ID)
		})

		it('should forward the requested device ID to the service', async () => {
			const deviceId = 'another-device'

			const response = await client.get(`${ROUTE_PREFIX}/${deviceId}`)

			expect(response.status).toBe(200)
			expect(get).toHaveBeenCalledExactlyOnceWith(deviceId)
		})

		it('should forward device retrieval errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			get.mockRejectedValueOnce(new Error('Device retrieval failed'))

			const response = await client.get(`${ROUTE_PREFIX}/${DEVICE_ID}`)

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)
		})
	})

	describe('GET /application/:applicationId', () => {
		it('should return devices belonging to an application', async () => {
			const response = await client.get(`${ROUTE_PREFIX}/application/${APPLICATION_ID}`)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				data: [device, secondDevice],
			})

			expect(getDevices).toHaveBeenCalledExactlyOnceWith(APPLICATION_ID)
			expect(get).not.toHaveBeenCalled()
			expect(getAll).not.toHaveBeenCalled()
		})

		it('should return an empty array when the application has no devices', async () => {
			getDevices.mockResolvedValueOnce([])

			const response = await client.get(`${ROUTE_PREFIX}/application/${APPLICATION_ID}`)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				data: [],
			})

			expect(getDevices).toHaveBeenCalledExactlyOnceWith(APPLICATION_ID)
		})

		it('should forward the requested application ID to the service', async () => {
			const applicationId = 'another-application'

			const response = await client.get(`${ROUTE_PREFIX}/application/${applicationId}`)

			expect(response.status).toBe(200)
			expect(getDevices).toHaveBeenCalledExactlyOnceWith(applicationId)
		})

		it('should forward application device retrieval errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			getDevices.mockRejectedValueOnce(new Error('Device retrieval failed'))

			const response = await client.get(`${ROUTE_PREFIX}/application/${APPLICATION_ID}`)

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)
		})
	})

	describe('DELETE /:id', () => {
		it('should delete a device', async () => {
			const response = await client.delete(`${ROUTE_PREFIX}/${DEVICE_ID}`)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				message: 'Device deleted successfully',
			})

			expect(deleteDevice).toHaveBeenCalledExactlyOnceWith(DEVICE_ID)
			expect(revokeDevice).not.toHaveBeenCalled()
			expect(restoreDevice).not.toHaveBeenCalled()
		})

		it('should forward the requested device ID to the service', async () => {
			const deviceId = 'another-device'

			const response = await client.delete(`${ROUTE_PREFIX}/${deviceId}`)

			expect(response.status).toBe(200)
			expect(deleteDevice).toHaveBeenCalledExactlyOnceWith(deviceId)
		})

		it('should forward device deletion errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			deleteDevice.mockRejectedValueOnce(new Error('Device deletion failed'))

			const response = await client.delete(`${ROUTE_PREFIX}/${DEVICE_ID}`)

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)
		})

		it('should return 404 when the device ID is missing', async () => {
			const response = await client.delete(ROUTE_PREFIX)

			expect(response.status).toBe(404)
			expect(deleteDevice).not.toHaveBeenCalled()
		})
	})

	describe('PATCH /:id/revoke', () => {
		it('should revoke a device', async () => {
			const response = await client.patch(`${ROUTE_PREFIX}/${DEVICE_ID}/revoke`)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				message: 'Device revoked successfully',
			})

			expect(revokeDevice).toHaveBeenCalledExactlyOnceWith(DEVICE_ID)
			expect(deleteDevice).not.toHaveBeenCalled()
			expect(restoreDevice).not.toHaveBeenCalled()
		})

		it('should forward the requested device ID to the service', async () => {
			const deviceId = 'another-device'

			const response = await client.patch(`${ROUTE_PREFIX}/${deviceId}/revoke`)

			expect(response.status).toBe(200)
			expect(revokeDevice).toHaveBeenCalledExactlyOnceWith(deviceId)
		})

		it('should forward device revocation errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			revokeDevice.mockRejectedValueOnce(new Error('Device revocation failed'))

			const response = await client.patch(`${ROUTE_PREFIX}/${DEVICE_ID}/revoke`)

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)
		})

		it('should return 404 when the device ID is missing', async () => {
			const response = await client.patch(`${ROUTE_PREFIX}/revoke`)

			expect(response.status).toBe(404)
			expect(revokeDevice).not.toHaveBeenCalled()
		})
	})

	describe('PATCH /:id/restore', () => {
		it('should restore a device', async () => {
			const response = await client.patch(`${ROUTE_PREFIX}/${DEVICE_ID}/restore`)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				message: 'Device restored successfully',
			})

			expect(restoreDevice).toHaveBeenCalledExactlyOnceWith(DEVICE_ID)
			expect(deleteDevice).not.toHaveBeenCalled()
			expect(revokeDevice).not.toHaveBeenCalled()
		})

		it('should forward the requested device ID to the service', async () => {
			const deviceId = 'another-device'

			const response = await client.patch(`${ROUTE_PREFIX}/${deviceId}/restore`)

			expect(response.status).toBe(200)
			expect(restoreDevice).toHaveBeenCalledExactlyOnceWith(deviceId)
		})

		it('should forward device restoration errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			restoreDevice.mockRejectedValueOnce(new Error('Device restoration failed'))

			const response = await client.patch(`${ROUTE_PREFIX}/${DEVICE_ID}/restore`)

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)
		})

		it('should return 404 when the device ID is missing', async () => {
			const response = await client.patch(`${ROUTE_PREFIX}/restore`)

			expect(response.status).toBe(404)
			expect(restoreDevice).not.toHaveBeenCalled()
		})
	})
})
