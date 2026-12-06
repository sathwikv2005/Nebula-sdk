import { getKeyAlias, getPublicKey, isHardwareBacked, keyExists, sign } from './crypto/keys'
import { ConfigurationError } from './errors/configuration'
import { forceLogin, isLoggedIn, login } from './services/auth'
import { NebulaFetch } from './services/fetch'
import { SessionStorage } from './storage/session'
import type { NebulaReactNativeConfig, NebulaReactNativeOptions } from './types/config'

const DEFAULT_CONFIG: NebulaReactNativeConfig = {
	requireHardwareBackedKeys: true,
	basePath: '/_nebula',
	enrollmentCodeLength: 6,
}

export class Nebula {
	private readonly config: NebulaReactNativeConfig
	private readonly sessions = new SessionStorage()

	constructor(options: NebulaReactNativeOptions = {}) {
		this.config = {
			requireHardwareBackedKeys:
				options.requireHardwareBackedKeys ?? DEFAULT_CONFIG.requireHardwareBackedKeys,
			basePath: (options.basePath ?? DEFAULT_CONFIG.basePath).replace(/\/+$/, ''),
			enrollmentCodeLength: options.enrollmentCodeLength ?? DEFAULT_CONFIG.enrollmentCodeLength,
		}
		if (
			!this.config.basePath.startsWith('/') ||
			this.config.basePath.startsWith('//') ||
			/[?#\\]/.test(this.config.basePath)
		) {
			throw new ConfigurationError('Invalid Nebula base path.')
		}
		if (
			!Number.isSafeInteger(this.config.enrollmentCodeLength) ||
			this.config.enrollmentCodeLength < 6 ||
			this.config.enrollmentCodeLength > 12
		) {
			throw new ConfigurationError('Enrollment code length must be an integer between 6 and 12.')
		}
	}

	/**
	 * Checks whether a device identity key exists locally
	 * for the specified server.
	 *
	 * This does not indicate whether the device is enrolled.
	 *
	 * @returns True if the key exists, otherwise false.
	 */
	keyExists(domain: string): Promise<boolean> {
		return keyExists(getKeyAlias(domain))
	}

	/**
	 * Retrieves the device's public key associated with the specified server.
	 * @returns The Base64-encoded DER public key, or null if no key exists.
	 */
	getPublicKey(domain: string): Promise<string | null> {
		return getPublicKey(getKeyAlias(domain))
	}

	/**
	 * Checks whether the device identity key associated with the
	 * specified server is backed by secure hardware.
	 *
	 * @returns True if the key is hardware-backed, or false if
	 * the key does not exist or is software-backed.
	 */
	isHardwareBacked(domain: string): Promise<boolean> {
		return isHardwareBacked(getKeyAlias(domain))
	}

	/**
	 * Signs a message using the device identity key associated
	 * with the specified server.
	 *
	 * @returns The Base64-encoded signature.
	 */
	sign(domain: string, message: string): Promise<string> {
		return sign(getKeyAlias(domain), message)
	}

	/**
	 * Authenticates with the specified server.
	 *
	 * Reuses an existing session if it is still valid.
	 *
	 * @returns The session token.
	 */
	login(url: string, fetchOptions?: RequestInit): Promise<string> {
		return login(this.sessions, url, this.config.basePath, fetchOptions)
	}

	/**
	 * Login bypassing the cached session
	 * @returns The newly issued session token.
	 */
	forceLogin(url: string, fetchOptions?: RequestInit): Promise<string> {
		return forceLogin(this.sessions, url, this.config.basePath, fetchOptions)
	}

	/**
	 *	Checks the local cache to see if a valid session exists
	 * @returns `true` if a valid session exists with the provided domain, else returns `false`
	 */
	isLoggedIn(url: string): Promise<boolean> {
		return isLoggedIn(this.sessions, url)
	}

	/**
	 * Makes a request to a nebula device protected endpoint.
	 * Automatically manages the authentication of the device
	 * @returns HTTP response.
	 */
	fetch(url: string, fetchOptions?: RequestInit): Promise<Response> {
		return NebulaFetch(this.sessions, this.config.basePath, url, fetchOptions)
	}

	// TODO: enroll(url: string): Promise<string>

	// TODO: isEnrolled(url: string): Promise<boolean>

	// TODO: forget(url: string): Promise<void>
}
