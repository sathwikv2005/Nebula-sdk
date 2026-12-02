import type { NebulaOptions } from '@nebula-sdk/core'
import type { AdminCredentials } from '../../src/types/config.js'

type CoreTestConfig = Omit<NebulaOptions, 'storage'>

export interface TestNebulaOptions extends CoreTestConfig {
	admin: AdminCredentials
}

export function createTestConfig(overrides: Partial<CoreTestConfig> = {}): CoreTestConfig {
	return {
		secret: 'a'.repeat(32),
		enrollmentCodeLength: 6,
		enrollmentCodeTtlMs: 300_000,
		challengeTtlMs: 60_000,
		sessionTtlMs: 900_000,
		...overrides,
	}
}

export function createTestNebulaOptions(
	overrides: Partial<CoreTestConfig> = {},
): TestNebulaOptions {
	return {
		...createTestConfig(overrides),
		admin: {
			username: 'test-admin',
			password: 'test-password',
		},
	}
}
