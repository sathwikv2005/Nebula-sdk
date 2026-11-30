import { vi } from 'vitest'

import type { NebulaConfig } from '../../src/types/config.js'
import type { StorageAdapter } from '../../src/storage/adapter.js'

export function createMockStorage() {
	return {
		createApplication: vi.fn(),
		getApplication: vi.fn(),
		getApplications: vi.fn(),
		updateApplication: vi.fn(),
		deleteApplication: vi.fn(),
	} satisfies Partial<StorageAdapter>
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
