import { hashSessionToken } from '../crypto/hash.js'
import { SessionError } from '../errors/session.js'
import type { NebulaConfig } from '../types/config.js'
import type { SessionWithDevice } from '../types/session.js'

const SERVICE_NAME = 'session'

export class SessionService {
	constructor(private readonly config: NebulaConfig) {}

	async validateSession(token: string): Promise<SessionWithDevice> {
		const tokenHash = hashSessionToken(token)
		const session = await this.config.storage.getSession(tokenHash)

		if (!session || session.expiresAt <= Date.now()) {
			throw new SessionError('Invalid or expired session.')
		}

		const device = await this.config.storage.getDevice(session.deviceId)

		if (!device || device.status !== 'active' || device.applicationId !== session.applicationId) {
			throw new SessionError('Invalid session.')
		}
		const { tokenHash: _, ...publicSession } = session
		return { session: publicSession, device }
	}

	async revokeSession(token: string): Promise<void> {
		const tokenHash = hashSessionToken(token)
		const session = await this.config.storage.getSession(tokenHash)

		if (!session) {
			return
		}

		await this.config.storage.revokeSession(session.id)

		await this.config.logger?.write({
			level: 'info',
			service: SERVICE_NAME,
			event: 'session.revoked',
			message: 'An authentication session was revoked.',
			metadata: {
				sessionId: session.id,
				deviceId: session.deviceId,
				applicationId: session.applicationId,
			},
		})
	}

	async revokeDeviceSessions(deviceId: string): Promise<number> {
		const revokedCount = await this.config.storage.revokeDeviceSessions(deviceId)

		await this.config.logger?.write({
			level: 'info',
			service: SERVICE_NAME,
			event: 'session.device_sessions_revoked',
			message: 'Authentication sessions for a device were revoked.',
			metadata: {
				deviceId,
				revokedCount,
			},
		})

		return revokedCount
	}
}
