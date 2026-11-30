import { vi } from 'vitest'

import type { NebulaConfig } from '../../src/types/config.js'
import type { StorageAdapter } from '../../src/storage/adapter.js'

export function createMockStorage() {
	return {
		// Applications
		createApplication: vi.fn(),
		getApplication: vi.fn(),
		getApplications: vi.fn(),
		updateApplication: vi.fn(),
		deleteApplication: vi.fn(),
		decrementDeviceCount: vi.fn(),

		// Enrollment
		getEnrollmentWindow: vi.fn(),
		enableEnrollment: vi.fn(),
		disableEnrollment: vi.fn(),
		createEnrollmentRequest: vi.fn(),
		approveEnrollment: vi.fn(),
		getEnrollmentReuests: vi.fn(),

		// Devices
		getDevice: vi.fn(),
		getDevices: vi.fn(),
		getAllDevices: vi.fn(),
		updateDevice: vi.fn(),
		deleteDevice: vi.fn(),

		// Challenges
		getChallenge: vi.fn(),
		addChallenge: vi.fn(),
		consumeChallenge: vi.fn(),
		deleteChallenge: vi.fn(),

		// Sessions
		addSession: vi.fn(),
		getSession: vi.fn(),
		revokeSession: vi.fn(),
		revokeDeviceSessions: vi.fn(),
	} satisfies StorageAdapter
}

export function createTestConfig(
	storage: Partial<StorageAdapter> = createMockStorage(),
): NebulaConfig {
	return {
		storage: storage as StorageAdapter,
		secret: 'a'.repeat(32),
		enrollmentCodeLength: 6,
		enrollmentCodeTtlMs: 300_000,
		challengeTtlMs: 60_000,
		sessionTtlMs: 900_000,
	}
}
