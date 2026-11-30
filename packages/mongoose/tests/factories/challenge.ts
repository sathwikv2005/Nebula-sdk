import type { Challenge } from '@nebula-sdk/core'

export function createChallenge(overrides: Partial<Challenge> = {}): Challenge {
	return {
		id: 'challenge-1',
		deviceId: 'device-1',
		applicationId: 'app-1',
		challengeHash: 'hashed-challenge',
		expiresAt: 10_000,
		...overrides,
	}
}
