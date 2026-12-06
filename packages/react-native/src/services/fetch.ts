import type { SessionStorage } from '../storage/session'
import { forceLogin, login } from './auth'

export async function NebulaFetch(
	sessions: SessionStorage,
	basePath: string,
	url: string,
	fetchOptions: RequestInit = {},
	identity?: string,
): Promise<Response> {
	const headers = new Headers(fetchOptions.headers)

	const request = (token: string): Promise<Response> => {
		headers.set('X-Nebula-Token', token)

		return fetch(url, {
			...fetchOptions,
			headers,
		})
	}

	const token = await login(sessions, url, basePath, {}, identity)
	const res = await request(token)

	if (res.status === 401) {
		const newToken = await forceLogin(sessions, url, basePath, {}, identity)
		return request(newToken)
	}

	return res
}
