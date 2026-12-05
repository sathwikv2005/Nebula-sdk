import { getOrigin } from '../util/url'
import type { Session } from '../types/session'

export class SessionStorage {
	private readonly sessions = new Map<string, Session>()

	set(url: string, session: Session): void {
		this.sessions.set(getOrigin(url), session)
	}

	get(url: string): Session | null {
		const origin = getOrigin(url)
		const session = this.sessions.get(origin)

		if (!session) return null

		if (session.expiresAt <= Date.now()) {
			this.sessions.delete(origin)
			return null
		}

		return session
	}

	remove(url: string): void {
		this.sessions.delete(getOrigin(url))
	}

	has(url: string): boolean {
		return this.get(url) !== null
	}

	clear(): void {
		this.sessions.clear()
	}
}
