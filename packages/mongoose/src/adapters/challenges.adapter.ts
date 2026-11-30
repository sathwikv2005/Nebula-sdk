import type { Challenge } from '@nebula-sdk/core'
import type { createNebulaModels } from '../models.js'

type NebulaModels = ReturnType<typeof createNebulaModels>

type StoredChallenge = Omit<Challenge, 'expiresAt' | 'consumedAt'> & {
	expiresAt: Date
	consumedAt: Date | null
}

function toChallenge(document: StoredChallenge): Challenge {
	return {
		...document,
		expiresAt: document.expiresAt.getTime(),
		consumedAt: document.consumedAt?.getTime(),
	}
}

export class ChallengesAdapter {
	constructor(private readonly models: NebulaModels) {}

	async getChallenge(deviceId: string): Promise<Challenge | null> {
		const challenge = await this.models.Challenges.findOne({ deviceId })
			.select({ _id: 0, __v: 0 })
			.lean<StoredChallenge>()
			.exec()

		return challenge ? toChallenge(challenge) : null
	}

	async addChallenge(challenge: Challenge): Promise<void> {
		await this.models.Challenges.findOneAndReplace(
			{ deviceId: challenge.deviceId },
			{
				...challenge,
				expiresAt: new Date(challenge.expiresAt),
				consumedAt: challenge.consumedAt != null ? new Date(challenge.consumedAt) : null,
			},
			{
				upsert: true,
				returnDocument: 'after',
				runValidators: true,
			},
		).exec()
	}

	async consumeChallenge(
		deviceId: string,
		challengeHash: string,
		now: number,
	): Promise<Challenge | null> {
		const challenge = await this.models.Challenges.findOneAndUpdate(
			{
				deviceId,
				challengeHash,
				consumedAt: null,
				expiresAt: { $gt: new Date(now) },
			},
			{ $set: { consumedAt: new Date(now) } },
			{ returnDocument: 'before' },
		)
			.select({ _id: 0, __v: 0 })
			.lean<StoredChallenge>()
			.exec()

		return challenge ? toChallenge(challenge) : null
	}

	async deleteChallenge(deviceId: string): Promise<void> {
		await this.models.Challenges.deleteOne({ deviceId }).exec()
	}
}
