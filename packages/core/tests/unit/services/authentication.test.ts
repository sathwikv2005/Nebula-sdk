import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { AuthenticationService } from '../../../src/services/authentication.js'
import { AuthenticationError } from '../../../src/errors/authentication.js'
import { hash, hashSessionToken } from '../../../src/crypto/hash.js'
import type { StorageAdapter } from '../../../src/storage/adapter.js'
import { createTestConfig } from '../../fixtures/config.js'

// Mock signature verification to isolate AuthenticationService logic.
const { verifySignatureMock } = vi.hoisted(() => ({
	verifySignatureMock: vi.fn(),
}))

vi.mock('../../../src/crypto/keys.js', () => ({
	verifySignature: verifySignatureMock,
}))

const SECRET = 'a'.repeat(32)
const NOW = new Date('2026-11-30T12:00:00.000Z').getTime()

const device = {
	id: 'device-123',
	applicationId: 'application-123',
	publicKey: 'test-public-key',
	status: 'active' as const,
}

const challenge = 'test-challenge'
const signature = 'test-signature'

function createStorage() {
	return {
		getDevice: vi.fn(),
		addChallenge: vi.fn(),
		getChallenge: vi.fn(),
		consumeChallenge: vi.fn(),
		updateDevice: vi.fn(),
		addSession: vi.fn(),
	} satisfies Partial<StorageAdapter>
}

describe('AuthenticationService', () => {
	let storage: ReturnType<typeof createStorage>
	let service: AuthenticationService

	beforeEach(() => {
		vi.useFakeTimers()
		vi.setSystemTime(NOW)

		storage = createStorage()

		storage.getDevice.mockResolvedValue(device)
		storage.addChallenge.mockResolvedValue(undefined)
		storage.getChallenge.mockResolvedValue(null)
		storage.consumeChallenge.mockResolvedValue(true)
		storage.updateDevice.mockResolvedValue(undefined)
		storage.addSession.mockResolvedValue(undefined)

		verifySignatureMock.mockReturnValue(true)

		service = new AuthenticationService(createTestConfig(storage))
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	describe('generateChallenge', () => {
		it('should generate and store a challenge for an active device', async () => {
			const result = await service.generateChallenge(device.id)

			expect(result).toEqual(expect.any(String))
			expect(result.length).toBeGreaterThan(0)

			expect(storage.getDevice).toHaveBeenCalledWith(device.id)
			expect(storage.addChallenge).toHaveBeenCalledOnce()

			expect(storage.addChallenge).toHaveBeenCalledWith(
				expect.objectContaining({
					deviceId: device.id,
					applicationId: device.applicationId,
					challengeHash: hash(result, SECRET),
					expiresAt: NOW + 60_000,
				}),
			)
		})

		it('should generate a unique challenge each time', async () => {
			const first = await service.generateChallenge(device.id)
			const second = await service.generateChallenge(device.id)

			expect(first).not.toBe(second)
		})

		it('should reject a non-existent device', async () => {
			storage.getDevice.mockResolvedValue(null)

			await expect(service.generateChallenge(device.id)).rejects.toThrow(AuthenticationError)

			expect(storage.addChallenge).not.toHaveBeenCalled()
		})

		it('should reject an inactive device', async () => {
			storage.getDevice.mockResolvedValue({
				...device,
				status: 'revoked',
			})

			await expect(service.generateChallenge(device.id)).rejects.toThrow('Invalid device.')

			expect(storage.addChallenge).not.toHaveBeenCalled()
		})

		it('should propagate storage errors', async () => {
			storage.addChallenge.mockRejectedValue(new Error('Storage unavailable'))

			await expect(service.generateChallenge(device.id)).rejects.toThrow('Storage unavailable')
		})
	})

	describe('verifyChallenge', () => {
		function setupValidChallenge() {
			storage.getChallenge.mockResolvedValue({
				id: 'challenge-123',
				deviceId: device.id,
				applicationId: device.applicationId,
				challengeHash: hash(challenge, SECRET),
				expiresAt: NOW + 60_000,
			})
		}

		it('should authenticate a device and create a session', async () => {
			setupValidChallenge()

			const session = await service.verifyChallenge(device.id, challenge, signature)

			expect(session).toEqual({
				token: expect.any(String),
				expiresAt: NOW + 900_000,
			})

			expect(session.token.length).toBeGreaterThan(0)

			expect(storage.getDevice).toHaveBeenCalledWith(device.id)
			expect(storage.getChallenge).toHaveBeenCalledWith(device.id)

			expect(storage.consumeChallenge).toHaveBeenCalledWith(device.id, hash(challenge, SECRET), NOW)

			expect(verifySignatureMock).toHaveBeenCalledWith(device.publicKey, challenge, signature)

			expect(storage.updateDevice).toHaveBeenCalledWith(device.id, {
				lastAuthenticatedAt: NOW,
			})

			expect(storage.addSession).toHaveBeenCalledOnce()

			const savedSession = storage.addSession.mock.calls[0][0]

			expect(savedSession).toEqual(
				expect.objectContaining({
					deviceId: device.id,
					applicationId: device.applicationId,
					tokenHash: hashSessionToken(session.token),
					createdAt: NOW,
					expiresAt: NOW + 900_000,
				}),
			)

			// The returned expiration must match the persisted expiration.
			expect(session.expiresAt).toBe(savedSession.expiresAt)

			// The raw session token must never be persisted.
			expect(savedSession.tokenHash).not.toBe(session.token)
			expect(savedSession).not.toHaveProperty('token')
		})

		it('should reject a non-existent device', async () => {
			storage.getDevice.mockResolvedValue(null)

			await expect(service.verifyChallenge(device.id, challenge, signature)).rejects.toThrow(
				'Invalid device.',
			)

			expect(storage.getChallenge).not.toHaveBeenCalled()
		})

		it('should reject an inactive device', async () => {
			storage.getDevice.mockResolvedValue({
				...device,
				status: 'revoked',
			})

			await expect(service.verifyChallenge(device.id, challenge, signature)).rejects.toThrow(
				'Invalid device.',
			)

			expect(storage.getChallenge).not.toHaveBeenCalled()
		})

		it('should reject when no challenge exists', async () => {
			storage.getChallenge.mockResolvedValue(null)

			await expect(service.verifyChallenge(device.id, challenge, signature)).rejects.toThrow(
				'Challenge not found.',
			)

			expect(storage.consumeChallenge).not.toHaveBeenCalled()
			expect(verifySignatureMock).not.toHaveBeenCalled()
		})

		it('should reject a challenge belonging to another application', async () => {
			storage.getChallenge.mockResolvedValue({
				id: 'challenge-123',
				deviceId: device.id,
				applicationId: 'another-application',
				challengeHash: hash(challenge, SECRET),
				expiresAt: NOW + 60_000,
			})

			await expect(service.verifyChallenge(device.id, challenge, signature)).rejects.toThrow(
				'Invalid challenge.',
			)

			expect(storage.consumeChallenge).not.toHaveBeenCalled()
			expect(verifySignatureMock).not.toHaveBeenCalled()
		})

		it('should reject an incorrect challenge', async () => {
			setupValidChallenge()

			await expect(
				service.verifyChallenge(device.id, 'incorrect-challenge', signature),
			).rejects.toThrow('Invalid challenge.')

			expect(storage.consumeChallenge).not.toHaveBeenCalled()
			expect(verifySignatureMock).not.toHaveBeenCalled()
		})

		it('should reject an expired or already consumed challenge', async () => {
			setupValidChallenge()
			storage.consumeChallenge.mockResolvedValue(false)

			await expect(service.verifyChallenge(device.id, challenge, signature)).rejects.toThrow(
				'Challenge expired or already consumed.',
			)

			expect(verifySignatureMock).not.toHaveBeenCalled()
			expect(storage.addSession).not.toHaveBeenCalled()
		})

		it('should reject an invalid signature', async () => {
			setupValidChallenge()
			verifySignatureMock.mockReturnValue(false)

			await expect(service.verifyChallenge(device.id, challenge, signature)).rejects.toThrow(
				'Invalid signature.',
			)

			// The challenge has already been consumed before signature verification.
			expect(storage.consumeChallenge).toHaveBeenCalledOnce()
			expect(storage.updateDevice).not.toHaveBeenCalled()
			expect(storage.addSession).not.toHaveBeenCalled()
		})

		it('should not create a session if updating the device fails', async () => {
			setupValidChallenge()
			storage.updateDevice.mockRejectedValue(new Error('Update failed'))

			await expect(service.verifyChallenge(device.id, challenge, signature)).rejects.toThrow(
				'Update failed',
			)

			expect(storage.addSession).not.toHaveBeenCalled()
		})

		it('should propagate challenge storage errors', async () => {
			storage.getChallenge.mockRejectedValue(new Error('Storage unavailable'))

			await expect(service.verifyChallenge(device.id, challenge, signature)).rejects.toThrow(
				'Storage unavailable',
			)
		})
	})
})
