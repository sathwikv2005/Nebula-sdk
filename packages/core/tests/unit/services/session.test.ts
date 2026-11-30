import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SessionService } from '../../../src/services/session.js'
import { SessionError } from '../../../src/errors/session.js'
import { hashSessionToken } from '../../../src/crypto/hash.js'

import { createMockStorage, createTestConfig } from '../../fixtures/config.js'

describe('SessionService', () => {
	let storage: ReturnType<typeof createMockStorage>
	let service: SessionService

	const now = 1_800_000_000_000
	const token = 'test-session-token'
	const tokenHash = hashSessionToken(token)

	const session = {
		id: 'session-1',
		tokenHash,
		deviceId: 'device-1',
		applicationId: 'application-1',
		createdAt: now - 60_000,
		expiresAt: now + 900_000,
	}

	const device = {
		id: 'device-1',
		applicationId: 'application-1',
		publicKey: 'test-public-key',
		algorithm: 'ed25519',
		info: {},
		status: 'active',
		createdAt: now - 120_000,
		lastAuthenticatedAt: now - 60_000,
	}

	beforeEach(() => {
		vi.restoreAllMocks()

		vi.spyOn(Date, 'now').mockReturnValue(now)

		storage = createMockStorage()
		service = new SessionService(createTestConfig(storage))
	})

	// -------------------------------------------------------------------------
	// validateSession
	// -------------------------------------------------------------------------

	describe('validateSession', () => {
		beforeEach(() => {
			storage.getSession.mockResolvedValue(session)
			storage.getDevice.mockResolvedValue(device)
		})

		it('should validate a session successfully', async () => {
			const result = await service.validateSession(token)

			expect(result).toEqual({
				session: {
					id: session.id,
					deviceId: session.deviceId,
					applicationId: session.applicationId,
					createdAt: session.createdAt,
					expiresAt: session.expiresAt,
				},
				device,
			})

			expect(storage.getSession).toHaveBeenCalledWith(tokenHash)
			expect(storage.getDevice).toHaveBeenCalledWith(session.deviceId)
		})

		it('should not expose the session token hash', async () => {
			const result = await service.validateSession(token)

			expect(result.session).not.toHaveProperty('tokenHash')
		})

		it('should reject when the session does not exist', async () => {
			storage.getSession.mockResolvedValue(null)

			await expect(service.validateSession(token)).rejects.toThrow('Invalid or expired session.')

			expect(storage.getDevice).not.toHaveBeenCalled()
		})

		it('should reject when the session has expired', async () => {
			storage.getSession.mockResolvedValue({
				...session,
				expiresAt: now - 1,
			})

			await expect(service.validateSession(token)).rejects.toThrow('Invalid or expired session.')

			expect(storage.getDevice).not.toHaveBeenCalled()
		})

		it('should reject when the session expires at the current timestamp', async () => {
			storage.getSession.mockResolvedValue({
				...session,
				expiresAt: now,
			})

			await expect(service.validateSession(token)).rejects.toThrow('Invalid or expired session.')

			expect(storage.getDevice).not.toHaveBeenCalled()
		})

		it('should reject when the associated device does not exist', async () => {
			storage.getDevice.mockResolvedValue(null)

			await expect(service.validateSession(token)).rejects.toThrow('Invalid session.')
		})

		it('should reject when the associated device has been revoked', async () => {
			storage.getDevice.mockResolvedValue({
				...device,
				status: 'revoked',
			})

			await expect(service.validateSession(token)).rejects.toThrow('Invalid session.')
		})

		it('should reject when the device belongs to another application', async () => {
			storage.getDevice.mockResolvedValue({
				...device,
				applicationId: 'another-application',
			})

			await expect(service.validateSession(token)).rejects.toThrow('Invalid session.')
		})
	})

	// -------------------------------------------------------------------------
	// revokeSession
	// -------------------------------------------------------------------------

	describe('revokeSession', () => {
		it('should revoke an existing session', async () => {
			storage.getSession.mockResolvedValue(session)
			storage.revokeSession.mockResolvedValue(undefined)

			await expect(service.revokeSession(token)).resolves.toBeUndefined()

			expect(storage.getSession).toHaveBeenCalledWith(tokenHash)
			expect(storage.revokeSession).toHaveBeenCalledWith(session.id)
		})

		it('should do nothing when the session does not exist', async () => {
			storage.getSession.mockResolvedValue(null)

			await expect(service.revokeSession(token)).resolves.toBeUndefined()

			expect(storage.revokeSession).not.toHaveBeenCalled()
		})
	})

	// -------------------------------------------------------------------------
	// revokeDeviceSessions
	// -------------------------------------------------------------------------

	describe('revokeDeviceSessions', () => {
		it('should revoke all sessions associated with a device', async () => {
			storage.revokeDeviceSessions.mockResolvedValue(3)

			await expect(service.revokeDeviceSessions('device-1')).resolves.toBe(3)

			expect(storage.revokeDeviceSessions).toHaveBeenCalledWith('device-1')
		})

		it('should return zero when no sessions were revoked', async () => {
			storage.revokeDeviceSessions.mockResolvedValue(0)

			await expect(service.revokeDeviceSessions('device-1')).resolves.toBe(0)
		})
	})
})
