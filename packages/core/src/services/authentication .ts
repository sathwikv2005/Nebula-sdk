import { randomUUID } from 'node:crypto'
import {
	generateChallenge,
	generateSessionToken,
	hash,
	hashSessionToken,
	verifyHash,
} from '../crypto/hash.js'
import { Challenge } from '../types/challenge.js'
import { NebulaConfig } from '../types/config.js'
import { verifySignature } from '../crypto/keys.js'
import { Session } from '../types/session.js'
import { AuthenticationError } from '../errors/authentication.js'
export class AuthenticationService {
	constructor(private readonly config: NebulaConfig) {}

	private async createSession(
		deviceId: string,
		applicationId: string,
		createdAt: number,
		ttl: number,
	): Promise<string> {
		const device = await this.config.storage.getDevice(deviceId)

		if (!device || device.status !== 'active' || device.applicationId !== applicationId) {
			throw new AuthenticationError('Invalid device.')
		}

		if (!Number.isSafeInteger(ttl) || ttl <= 0) {
			throw new AuthenticationError('Invalid session TTL.')
		}

		if (!Number.isSafeInteger(createdAt) || createdAt < 0) {
			throw new AuthenticationError('Invalid session creation time.')
		}

		const token = generateSessionToken()

		const toSave: Session = {
			id: randomUUID(),
			tokenHash: hashSessionToken(token),
			deviceId,
			applicationId,
			createdAt,
			expiresAt: createdAt + ttl,
		}

		await this.config.storage.addSession(toSave)

		return token
	}

	async generateChallenge(deviceId: string): Promise<string> {
		const device = await this.config.storage.getDevice(deviceId)

		if (!device || device.status !== 'active') {
			throw new AuthenticationError('Invalid device.')
		}

		const challenge = generateChallenge()
		const challengeHash = hash(challenge, this.config.secret)
		const now = Date.now()

		const toSave: Challenge = {
			id: randomUUID(),
			deviceId: device.id,
			applicationId: device.applicationId,
			challengeHash,
			expiresAt: now + this.config.challengeTtlMs,
		}

		await this.config.storage.addChallenge(toSave)

		return challenge
	}

	async verifyChallenge(deviceId: string, challenge: string, signature: string): Promise<string> {
		const device = await this.config.storage.getDevice(deviceId)

		if (!device || device.status !== 'active') {
			throw new AuthenticationError('Invalid device.')
		}

		const storedChallenge = await this.config.storage.getChallenge(deviceId)

		if (!storedChallenge) {
			throw new AuthenticationError('Challenge not found.')
		}

		if (storedChallenge.applicationId !== device.applicationId) {
			throw new AuthenticationError('Invalid challenge.')
		}

		if (!verifyHash(challenge, storedChallenge.challengeHash, this.config.secret)) {
			throw new AuthenticationError('Invalid challenge.')
		}

		const challengeHash = hash(challenge, this.config.secret)

		const consumed = await this.config.storage.consumeChallenge(deviceId, challengeHash, Date.now())

		if (!consumed) {
			throw new AuthenticationError('Challenge expired or already consumed.')
		}

		const validSignature = verifySignature(device.publicKey, challenge, signature)

		if (!validSignature) {
			throw new AuthenticationError('Invalid signature.')
		}

		const now = Date.now()

		await this.config.storage.updateDevice(deviceId, {
			lastAuthenticatedAt: now,
		})

		const sessionToken = await this.createSession(
			deviceId,
			device.applicationId,
			now,
			this.config.sessionTtlMs,
		)
		return sessionToken
	}
}
