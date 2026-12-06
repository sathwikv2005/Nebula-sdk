import { getKeyAlias, getPublicKey, isHardwareBacked, keyExists, sign } from './crypto/keys'
import { ConfigurationError } from './errors/configuration'
import { forceLogin, isLoggedIn, login } from './services/auth'
import { forget, isEnrolled, requestEnrollment } from './services/enrollment'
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
	 * Checks whether a device identity key exists locally.
	 *
	 * This does not indicate whether the device is enrolled.
	 *
	 * @param identity Server URL or custom device identity.
	 * @returns True if the key exists, otherwise false.
	 */
	keyExists(identity: string): Promise<boolean> {
		return keyExists(getKeyAlias(identity))
	}

	/**
	 * Retrieves the public key associated with the specified identity.
	 *
	 * @param identity Server URL or custom device identity.
	 * @returns The Base64-encoded DER public key, or null if no key exists.
	 */
	getPublicKey(identity: string): Promise<string | null> {
		return getPublicKey(getKeyAlias(identity))
	}

	/**
	 * Checks whether the specified device identity key is backed
	 * by secure hardware.
	 *
	 * @param identity Server URL or custom device identity.
	 * @returns True if hardware-backed, otherwise false.
	 */
	isHardwareBacked(identity: string): Promise<boolean> {
		return isHardwareBacked(getKeyAlias(identity))
	}

	/**
	 * Signs a message using the specified device identity key.
	 *
	 * @param identity Server URL or custom device identity.
	 * @param message The message to sign.
	 * @returns The Base64-encoded signature.
	 */
	sign(identity: string, message: string): Promise<string> {
		return sign(getKeyAlias(identity), message)
	}

	/**
	 * Authenticates with the specified server.
	 *
	 * Reuses an existing session if it is still valid.
	 * @param identity Server URL or custom device identity.
	 * @returns The session token.
	 */
	login(url: string, fetchOptions?: RequestInit, identity?: string): Promise<string> {
		return login(this.sessions, url, this.config.basePath, fetchOptions, identity)
	}

	/**
	 * Login bypassing the cached session
	 * @param identity Server URL or custom device identity.
	 * @returns The newly issued session token.
	 */
	forceLogin(url: string, fetchOptions?: RequestInit, identity?: string): Promise<string> {
		return forceLogin(this.sessions, url, this.config.basePath, fetchOptions, identity)
	}

	/**
	 * Checks whether a locally cached, unexpired session exists
	 * for the specified server and device identity.
	 *
	 * @param url Server URL.
	 * @param identity Server URL or custom device identity.
	 * @returns True if an unexpired cached session exists.
	 */
	isLoggedIn(url: string, identity?: string): Promise<boolean> {
		return isLoggedIn(this.sessions, url, identity)
	}

	/**
	 * Makes a request to a nebula device protected endpoint.
	 * Automatically manages the authentication of the device
	 * @param identity Server URL or custom device identity.
	 * @returns HTTP response.
	 */
	fetch(url: string, fetchOptions?: RequestInit, identity?: string): Promise<Response> {
		return NebulaFetch(this.sessions, this.config.basePath, url, fetchOptions, identity)
	}

	/**
	 * Generates a device identity key and submits an enrollment request
	 * to the specified server.
	 *
	 * Administrator approval may be required before authentication.
	 *
	 * @param url Server URL.
	 * @param identity Optional custom device identity.
	 * @returns The enrollment code.
	 */
	requestEnrollment(url: string, identity?: string): Promise<string> {
		return requestEnrollment(
			url,
			this.config.basePath,
			this.config.enrollmentCodeLength,
			this.config.requireHardwareBackedKeys,
			identity,
		)
	}

	/**
	 * Checks whether local enrollment credentials and the associated
	 * device identity key exist.
	 *
	 * This does not verify whether the server has approved, revoked,
	 * or deleted the device.
	 *
	 * @param identity Server URL or custom device identity.
	 * @returns True if local enrollment credentials and key exist.
	 */
	isEnrolled(identity: string): Promise<boolean> {
		return isEnrolled(identity)
	}

	/**
	 * Removes the locally stored device identity key, device credentials,
	 * and all cached sessions associated with the specified identity.
	 *
	 * This does not revoke or delete the device on the server.
	 *
	 * @param identity Server URL or custom device identity.
	 */
	forget(identity: string): Promise<void> {
		return forget(this.sessions, identity)
	}
}
