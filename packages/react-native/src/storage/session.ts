import { getOrigin } from '../util/url'
import { getKeyAlias } from '../crypto/keys'
import type { Session } from '../types/session'

export class SessionStorage {
	private readonly sessions = new Map<string, Session>()

	private getSessionKey(url: string, identity?: string): string {
		return JSON.stringify([getOrigin(url), getKeyAlias(identity ?? url)])
	}

	set(url: string, session: Session, identity?: string): void {
		this.sessions.set(this.getSessionKey(url, identity), session)
	}

	get(url: string, identity?: string): Session | null {
		const key = this.getSessionKey(url, identity)
		const session = this.sessions.get(key)

		if (!session) return null

		if (session.expiresAt <= Date.now()) {
			this.sessions.delete(key)
			return null
		}

		return session
	}

	remove(url: string, identity?: string): void {
		this.sessions.delete(this.getSessionKey(url, identity))
	}

	has(url: string, identity?: string): boolean {
		return this.get(url, identity) !== null
	}

	clear(): void {
		this.sessions.clear()
	}
}
