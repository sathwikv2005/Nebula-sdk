import { getKeyAlias } from '../crypto/keys'
import { NebulaError, NetworkRequestError } from '../errors'
import NativeNebula from '../NativeNebula'
import type { SessionStorage } from '../storage/session'
import type { ApiResponse } from '../types/apiResponse'
import type { DeviceCredentials } from '../types/device'
import type { Session } from '../types/session'
import { getOrigin } from '../util/url'

async function request(endpoint: string, options: RequestInit): Promise<ApiResponse<null>> {
	let res: Response

	try {
		res = await fetch(endpoint, options)
	} catch (error) {
		throw new NetworkRequestError(`Network request failed: ${endpoint}`, { cause: error })
	}

	let raw: ApiResponse<null>

	try {
		raw = await res.json()
	} catch (error) {
		throw new NetworkRequestError(`Invalid server response: ${endpoint} (HTTP ${res.status})`, {
			cause: error,
		})
	}

	if (!res.ok || !raw.success) {
		throw new NebulaError(raw.error?.message ?? `Request failed: ${endpoint} (HTTP ${res.status})`)
	}

	return raw
}

async function requestChallenge(
	domain: string,
	basePath: string,
	deviceId: string,
	fetchOptions?: RequestInit,
): Promise<string> {
	const endpoint = `${domain}${basePath}/auth/challenge/${encodeURIComponent(deviceId)}`

	const raw = await request(endpoint, {
		...fetchOptions,
		method: 'GET',
		body: undefined,
	})

	if (!raw.challenge) {
		throw new NebulaError('Server returned an invalid authentication challenge.')
	}

	return raw.challenge
}

async function verifySignature(
	domain: string,
	basePath: string,
	deviceId: string,
	challenge: string,
	signature: string,
	fetchOptions?: RequestInit,
): Promise<Session> {
	const endpoint = `${domain}${basePath}/auth/verify/${encodeURIComponent(deviceId)}`

	const headers = new Headers(fetchOptions?.headers)
	headers.set('Content-Type', 'application/json')

	const raw = await request(endpoint, {
		...fetchOptions,
		headers,
		method: 'POST',
		body: JSON.stringify({ challenge, signature }),
	})

	if (
		!raw.session?.token ||
		!Number.isSafeInteger(raw.session.expiresAt) ||
		raw.session.expiresAt <= Date.now()
	) {
		throw new NebulaError('Server returned an invalid authentication session.')
	}

	return raw.session
}

export async function forceLogin(
	sessions: SessionStorage,
	url: string,
	basePath: string,
	fetchOptions?: RequestInit,
	identity?: string,
): Promise<string> {
	const domain = getOrigin(url)
	const keyAlias = getKeyAlias(identity ?? url)

	const storedDevice = await NativeNebula.getItem(`device:${keyAlias}`)

	if (storedDevice === null) {
		throw new NebulaError(
			'Device is not enrolled with this server. Please enroll before authenticating.',
		)
	}

	let device: DeviceCredentials

	try {
		device = JSON.parse(storedDevice)

		if (!device || typeof device.deviceId !== 'string' || !device.deviceId.trim()) {
			throw new Error('Invalid device ID.')
		}
	} catch (error) {
		throw new NebulaError('Stored device credentials are invalid.', { cause: error })
	}

	if (!(await NativeNebula.hasKey(keyAlias))) {
		throw new NebulaError('Device identity key is missing. Please re-enroll with this server.')
	}

	const challenge = await requestChallenge(domain, basePath, device.deviceId, fetchOptions)

	const signature = await NativeNebula.sign(keyAlias, challenge)

	const session = await verifySignature(
		domain,
		basePath,
		device.deviceId,
		challenge,
		signature,
		fetchOptions,
	)

	sessions.set(url, session, identity)

	return session.token
}

export async function isLoggedIn(
	sessions: SessionStorage,
	url: string,
	identity?: string,
): Promise<boolean> {
	return sessions.has(url, identity)
}

export async function login(
	sessions: SessionStorage,
	url: string,
	basePath: string,
	fetchOptions?: RequestInit,
	identity?: string,
): Promise<string> {
	const cached = sessions.get(url, identity)
	if (cached !== null) return cached.token

	return forceLogin(sessions, url, basePath, fetchOptions, identity)
}
