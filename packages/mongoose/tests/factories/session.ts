import { randomUUID } from 'node:crypto'

import type { Session } from '@nebula-sdk/core'

export function createSession(overrides: Partial<Session> = {}): Session {
	return {
		id: randomUUID(),
		tokenHash: `test-token-hash-${randomUUID()}`,
		deviceId: randomUUID(),
		applicationId: 'app-1',
		createdAt: Date.now(),
		expiresAt: Date.now() + 60_000,
		...overrides,
	}
}
