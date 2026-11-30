import { randomUUID } from 'node:crypto'

import type { Device } from '@nebula-sdk/core'

export function createDevice(overrides: Partial<Device> = {}): Device {
	return {
		id: 'device-1',
		applicationId: 'app-1',
		publicKey: `test-public-key-${randomUUID()}`,
		info: {
			name: 'Test Device',
			platform: 'Windows',
			os: 'Windows',
			osVersion: '11',
			appVersion: '1.0.0',
		},
		status: 'active',
		createdAt: 1000,
		lastAuthenticatedAt: null,
		...overrides,
	}
}
