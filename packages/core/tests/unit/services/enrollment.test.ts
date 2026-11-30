import { generateKeyPairSync } from 'node:crypto'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { EnrollmentService } from '../../../src/services/enrollment.js'
import { EnrollmentError } from '../../../src/errors/index.js'

import { createMockStorage, createTestConfig } from '../../fixtures/config.js'

const { publicKey: generatedPublicKey } = generateKeyPairSync('ed25519')

const publicKey = generatedPublicKey
	.export({
		type: 'spki',
		format: 'der',
	})
	.toString('base64')

describe('EnrollmentService', () => {
	let storage: ReturnType<typeof createMockStorage>
	let service: EnrollmentService

	const now = 1_800_000_000_000
	const code = '123456'

	beforeEach(() => {
		vi.restoreAllMocks()

		vi.spyOn(Date, 'now').mockReturnValue(now)

		storage = createMockStorage()
		service = new EnrollmentService(createTestConfig(storage))
	})

	// -------------------------------------------------------------------------
	// getRequests
	// -------------------------------------------------------------------------

	describe('getRequests', () => {
		it('should return enrollment requests from storage', async () => {
			const requests = [
				{
					id: 'request-1',
					status: 'pending',
				},
			]

			storage.getEnrollmentReuests.mockResolvedValue(requests)

			await expect(service.getRequests()).resolves.toEqual(requests)

			expect(storage.getEnrollmentReuests).toHaveBeenCalledOnce()
		})
	})

	// -------------------------------------------------------------------------
	// enrollmentWindow
	// -------------------------------------------------------------------------

	describe('enrollmentWindow', () => {
		it('should return the current enrollment window', async () => {
			const window = { expiresAt: now + 300_000 }

			storage.getEnrollmentWindow.mockResolvedValue(window)

			await expect(service.enrollmentWindow()).resolves.toEqual(window)

			expect(storage.getEnrollmentWindow).toHaveBeenCalledOnce()
		})

		it('should return null when no enrollment window exists', async () => {
			storage.getEnrollmentWindow.mockResolvedValue(null)

			await expect(service.enrollmentWindow()).resolves.toBeNull()
		})
	})

	// -------------------------------------------------------------------------
	// enable
	// -------------------------------------------------------------------------

	describe('enable', () => {
		it('should enable enrollment and return its expiration time', async () => {
			const expiresAt = now + 300_000

			storage.enableEnrollment.mockResolvedValue(true)

			await expect(service.enable()).resolves.toEqual({ expiresAt })

			expect(storage.enableEnrollment).toHaveBeenCalledWith(expiresAt, now)
		})

		it('should throw EnrollmentError when enrollment cannot be enabled', async () => {
			storage.enableEnrollment.mockResolvedValue(false)

			await expect(service.enable()).rejects.toThrow(EnrollmentError)
			await expect(service.enable()).rejects.toThrow('Could not enable enrollment')
		})
	})

	// -------------------------------------------------------------------------
	// disable
	// -------------------------------------------------------------------------

	describe('disable', () => {
		it('should disable enrollment', async () => {
			storage.disableEnrollment.mockResolvedValue(undefined)

			await expect(service.disable()).resolves.toBeUndefined()

			expect(storage.disableEnrollment).toHaveBeenCalledOnce()
		})
	})

	// -------------------------------------------------------------------------
	// request
	// -------------------------------------------------------------------------

	describe('request', () => {
		beforeEach(() => {
			storage.getEnrollmentWindow.mockResolvedValue({
				expiresAt: now + 300_000,
			})

			storage.createEnrollmentRequest.mockResolvedValue(true)
		})

		it('should create an enrollment request successfully', async () => {
			const deviceId = await service.request({
				code,
				publicKey,
			})

			expect(deviceId).toEqual(expect.any(String))

			expect(storage.getEnrollmentWindow).toHaveBeenCalledOnce()
			expect(storage.createEnrollmentRequest).toHaveBeenCalledOnce()

			const [request, timestamp] = storage.createEnrollmentRequest.mock.calls[0]

			expect(timestamp).toBe(now)

			expect(request).toEqual(
				expect.objectContaining({
					id: expect.any(String),
					deviceId,
					publicKey,
					info: {},
					status: 'pending',
					createdAt: now,
					expiresAt: now + 300_000,
				}),
			)

			expect(request.codeHash).not.toBe(code)
		})

		it('should preserve the provided device information', async () => {
			const info = {
				name: 'Test Device',
				platform: 'android',
			}

			await service.request({
				code,
				publicKey,
				info,
			})

			const [request] = storage.createEnrollmentRequest.mock.calls[0]

			expect(request.info).toEqual(info)
		})

		it('should reject when enrollment is disabled', async () => {
			storage.getEnrollmentWindow.mockResolvedValue(null)

			await expect(service.request({ code, publicKey })).rejects.toThrow(
				'Device enrollment is disabled or the enrollment window has expired',
			)

			expect(storage.createEnrollmentRequest).not.toHaveBeenCalled()
		})

		it('should reject when the enrollment window has expired', async () => {
			storage.getEnrollmentWindow.mockResolvedValue({
				expiresAt: now,
			})

			await expect(service.request({ code, publicKey })).rejects.toThrow(EnrollmentError)

			expect(storage.createEnrollmentRequest).not.toHaveBeenCalled()
		})

		it('should reject when the enrollment code is invalid', async () => {
			const invalidCodes = ['12345', '1234567', 'abcdef', '12345a', '']

			for (const invalidCode of invalidCodes) {
				await expect(
					service.request({
						code: invalidCode,
						publicKey,
					}),
				).rejects.toThrow('Invalid enrollment code')
			}

			expect(storage.createEnrollmentRequest).not.toHaveBeenCalled()
		})

		it('should reject when the enrollment code is not a string', async () => {
			await expect(
				service.request({
					code: null as unknown as string,
					publicKey,
				}),
			).rejects.toThrow('Invalid enrollment code')
		})

		it('should reject an invalid public key', async () => {
			await expect(
				service.request({
					code,
					publicKey: 'invalid-public-key',
				}),
			).rejects.toThrow('Invalid public key')

			expect(storage.createEnrollmentRequest).not.toHaveBeenCalled()
		})

		it('should reject when storage cannot create the enrollment request', async () => {
			storage.createEnrollmentRequest.mockResolvedValue(false)

			await expect(service.request({ code, publicKey })).rejects.toThrow(
				'Enrollment window is unavailable or another device has already requested enrollment',
			)
		})
	})

	// -------------------------------------------------------------------------
	// approve
	// -------------------------------------------------------------------------

	describe('approve', () => {
		const applicationId = 'application-1'
		const requestId = 'request-1'

		const application = {
			id: applicationId,
			deviceCount: 2,
		}

		const device = {
			id: 'device-1',
			applicationId,
			publicKey,
			status: 'active',
		}

		beforeEach(() => {
			storage.getApplication.mockResolvedValue(application)
			storage.approveEnrollment.mockResolvedValue(device)
			storage.updateApplication.mockResolvedValue(undefined)
		})

		it('should approve an enrollment request successfully', async () => {
			const result = await service.approve(requestId, applicationId, code)

			expect(result).toEqual(device)

			expect(storage.getApplication).toHaveBeenCalledWith(applicationId)

			expect(storage.approveEnrollment).toHaveBeenCalledWith(
				expect.any(String),
				requestId,
				applicationId,
				now,
			)

			expect(storage.updateApplication).toHaveBeenCalledWith(applicationId, { deviceCount: 3 })
		})

		it('should throw when the application does not exist', async () => {
			storage.getApplication.mockResolvedValue(null)

			await expect(service.approve(requestId, applicationId, code)).rejects.toThrow(
				'Application not found',
			)

			expect(storage.approveEnrollment).not.toHaveBeenCalled()
			expect(storage.updateApplication).not.toHaveBeenCalled()
		})

		it('should throw when the enrollment request cannot be approved', async () => {
			storage.approveEnrollment.mockResolvedValue(null)

			await expect(service.approve(requestId, applicationId, code)).rejects.toThrow(
				'Enrollment request not found, expired, or already processed',
			)

			expect(storage.updateApplication).not.toHaveBeenCalled()
		})

		it('should increment the application device count after approval', async () => {
			storage.getApplication.mockResolvedValue({
				...application,
				deviceCount: 10,
			})

			await service.approve(requestId, applicationId, code)

			expect(storage.updateApplication).toHaveBeenCalledWith(applicationId, { deviceCount: 11 })
		})
	})
})
