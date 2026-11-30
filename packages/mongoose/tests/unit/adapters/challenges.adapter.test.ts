import { beforeAll, describe, expect, it } from 'vitest'

import { ChallengesAdapter } from '../../../src/adapters/challenges.adapter.js'

import { setupMongooseTestContext } from '../../setup/mongoose.js'
import { createChallenge } from '../../factories/challenge.js'

describe('ChallengesAdapter', () => {
	const db = setupMongooseTestContext()

	let adapter: ChallengesAdapter

	beforeAll(() => {
		adapter = new ChallengesAdapter(db.models)
	})

	describe('getChallenge', () => {
		it('should return a challenge for an existing device', async () => {
			const challenge = createChallenge({
				expiresAt: Date.now() + 60_000,
			})

			await adapter.addChallenge(challenge)

			await expect(adapter.getChallenge('device-1')).resolves.toEqual(challenge)
		})

		it('should return null when the challenge does not exist', async () => {
			await expect(adapter.getChallenge('unknown-device')).resolves.toBeNull()
		})

		it('should return timestamps as numbers', async () => {
			const challenge = createChallenge({
				expiresAt: Date.now() + 60_000,
				consumedAt: Date.now(),
			})

			await adapter.addChallenge(challenge)

			const result = await adapter.getChallenge('device-1')

			expect(typeof result?.expiresAt).toBe('number')
			expect(typeof result?.consumedAt).toBe('number')
		})
	})

	describe('addChallenge', () => {
		it('should create a new challenge', async () => {
			const challenge = createChallenge({
				expiresAt: Date.now() + 60_000,
			})

			await adapter.addChallenge(challenge)

			const stored = await db.models.Challenges.findOne({
				deviceId: challenge.deviceId,
			})
				.lean()
				.exec()

			expect(stored).not.toBeNull()
			expect(stored?.id).toBe(challenge.id)
			expect(stored?.challengeHash).toBe(challenge.challengeHash)
		})

		it('should store timestamps as MongoDB dates', async () => {
			const challenge = createChallenge({
				expiresAt: Date.now() + 60_000,
				consumedAt: Date.now(),
			})

			await adapter.addChallenge(challenge)

			const stored = await db.models.Challenges.findOne({
				deviceId: challenge.deviceId,
			})
				.lean()
				.exec()

			expect(stored?.expiresAt).toBeInstanceOf(Date)
			expect(stored?.consumedAt).toBeInstanceOf(Date)
		})

		it('should replace an existing challenge for the same device', async () => {
			await adapter.addChallenge(
				createChallenge({
					expiresAt: Date.now() + 60_000,
				}),
			)

			const replacement = createChallenge({
				id: 'challenge-2',
				challengeHash: 'new-hash',
				expiresAt: Date.now() + 120_000,
			})

			await adapter.addChallenge(replacement)

			await expect(adapter.getChallenge('device-1')).resolves.toEqual(replacement)

			const count = await db.models.Challenges.countDocuments({
				deviceId: 'device-1',
			})

			expect(count).toBe(1)
		})

		it('should preserve a consumedAt timestamp of zero', async () => {
			const challenge = createChallenge({
				expiresAt: Date.now() + 60_000,
				consumedAt: 0,
			})

			await adapter.addChallenge(challenge)

			const stored = await db.models.Challenges.findOne({
				deviceId: challenge.deviceId,
			})
				.lean()
				.exec()

			expect(stored?.consumedAt).toEqual(new Date(0))
		})
	})

	describe('consumeChallenge', () => {
		it('should consume a valid challenge and return its previous state', async () => {
			const now = Date.now()

			const challenge = createChallenge({
				expiresAt: now + 60_000,
			})

			await adapter.addChallenge(challenge)

			const consumed = await adapter.consumeChallenge(
				challenge.deviceId,
				challenge.challengeHash,
				now,
			)

			expect(consumed).toEqual(challenge)

			const stored = await db.models.Challenges.findOne({
				deviceId: challenge.deviceId,
			})
				.lean()
				.exec()

			expect(stored?.consumedAt).toEqual(new Date(now))
		})

		it('should return null when the device does not exist', async () => {
			await expect(
				adapter.consumeChallenge('unknown-device', 'hashed-challenge', Date.now()),
			).resolves.toBeNull()
		})

		it('should return null when the challenge hash does not match', async () => {
			const challenge = createChallenge({
				expiresAt: Date.now() + 60_000,
			})

			await adapter.addChallenge(challenge)

			await expect(
				adapter.consumeChallenge(challenge.deviceId, 'wrong-hash', Date.now()),
			).resolves.toBeNull()
		})

		it('should return null when the challenge has expired', async () => {
			const expiresAt = Date.now() + 30_000

			const challenge = createChallenge({ expiresAt })

			await adapter.addChallenge(challenge)

			await expect(
				adapter.consumeChallenge(challenge.deviceId, challenge.challengeHash, expiresAt),
			).resolves.toBeNull()
		})

		it('should return null when the challenge was already consumed', async () => {
			const now = Date.now()

			const challenge = createChallenge({
				expiresAt: now + 60_000,
			})

			await adapter.addChallenge(challenge)

			await adapter.consumeChallenge(challenge.deviceId, challenge.challengeHash, now)

			await expect(
				adapter.consumeChallenge(challenge.deviceId, challenge.challengeHash, now + 1),
			).resolves.toBeNull()
		})

		it('should allow consuming a challenge before its expiration', async () => {
			const expiresAt = Date.now() + 60_000

			const challenge = createChallenge({ expiresAt })

			await adapter.addChallenge(challenge)

			const result = await adapter.consumeChallenge(
				challenge.deviceId,
				challenge.challengeHash,
				expiresAt - 1,
			)

			expect(result).not.toBeNull()
		})

		it('should only consume the challenge once', async () => {
			const now = Date.now()

			const challenge = createChallenge({
				expiresAt: now + 60_000,
			})

			await adapter.addChallenge(challenge)

			const first = await adapter.consumeChallenge(challenge.deviceId, challenge.challengeHash, now)

			const second = await adapter.consumeChallenge(
				challenge.deviceId,
				challenge.challengeHash,
				now + 1,
			)

			expect(first).not.toBeNull()
			expect(second).toBeNull()
		})
	})

	describe('deleteChallenge', () => {
		it('should delete an existing challenge', async () => {
			const challenge = createChallenge({
				expiresAt: Date.now() + 60_000,
			})

			await adapter.addChallenge(challenge)
			await adapter.deleteChallenge(challenge.deviceId)

			await expect(adapter.getChallenge(challenge.deviceId)).resolves.toBeNull()
		})

		it('should not throw when the challenge does not exist', async () => {
			await expect(adapter.deleteChallenge('unknown-device')).resolves.toBeUndefined()
		})
	})
})
