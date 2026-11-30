import type { Application } from '@nebula-sdk/core'

export function createApplication(overrides: Partial<Application> = {}): Application {
	return {
		id: 'app-1',
		name: 'Test Application',
		deviceCount: 0,
		createdAt: 1000,
		updatedAt: 1000,
		...overrides,
	}
}
