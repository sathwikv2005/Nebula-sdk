import { randomUUID } from 'node:crypto'

import type { EnrollmentRequest } from '@nebula-sdk/core'

export function createEnrollment(overrides: Partial<EnrollmentRequest> = {}): EnrollmentRequest {
	return {
		id: randomUUID(),
		deviceId: randomUUID(),
		codeHash: 'test-code-hash',
		publicKey: `test-public-key-${randomUUID()}`,
		info: {
			name: 'Test Device',
			platform: 'Windows',
			os: 'Windows',
			osVersion: '11',
			appVersion: '1.0.0',
		},
		status: 'pending',
		createdAt: Date.now(),
		expiresAt: Date.now() + 60_000,
		...overrides,
	}
}
