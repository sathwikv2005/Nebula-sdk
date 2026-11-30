import { Session } from '@nebula-sdk/core'
import type { createNebulaModels } from '../models.js'

type NebulaModels = ReturnType<typeof createNebulaModels>

type SessionDocument = Omit<Session, 'createdAt' | 'expiresAt'> & {
	createdAt: Date
	expiresAt: Date
}

export class SessionAdapter {
	constructor(private readonly models: NebulaModels) {}

	async addSession(session: Session): Promise<void> {
		const document = {
			...session,
			createdAt: new Date(session.createdAt),
			expiresAt: new Date(session.expiresAt),
		}

		await this.models.Session.findOneAndReplace({ deviceId: session.deviceId }, document, {
			upsert: true,
			returnDocument: 'after',
			runValidators: true,
		}).exec()
	}

	async getSession(tokenHash: string): Promise<Session | null> {
		const session = await this.models.Session.findOne({
			tokenHash,
			expiresAt: { $gt: new Date() },
		})
			.select({ _id: 0 })
			.lean<SessionDocument>()
			.exec()

		if (!session) return null

		return {
			...session,
			createdAt: new Date(session.createdAt).getTime(),
			expiresAt: new Date(session.expiresAt).getTime(),
		}
	}

	async revokeSession(sessionId: string): Promise<boolean> {
		const result = await this.models.Session.deleteOne({
			id: sessionId,
		}).exec()

		return result.deletedCount > 0
	}

	async revokeDeviceSessions(deviceId: string): Promise<number> {
		const result = await this.models.Session.deleteMany({
			deviceId,
		}).exec()

		return result.deletedCount
	}

	async deleteExpiredSessions(now: Date = new Date()): Promise<number> {
		const result = await this.models.Session.deleteMany({
			expiresAt: { $lte: now },
		}).exec()

		return result.deletedCount
	}
}
