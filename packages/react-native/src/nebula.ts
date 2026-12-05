import { getKeyAlias, sign } from './crypto/keys'
import { ConfigurationError } from './errors/configuration'
import { forceLogin, login } from './services/auth'
import { SessionStorage } from './storage/session'
import type { NebulaReactNativeConfig, NebulaReactNativeOptions } from './types/config'

const DEFAULT_CONFIG: NebulaReactNativeConfig = {
	requireHardwareBackedKeys: true,
	basePath: '/_nebula',
}

export class Nebula {
	private readonly config: NebulaReactNativeConfig
	private readonly sessions = new SessionStorage()

	constructor(options: NebulaReactNativeOptions = {}) {
		this.config = {
			requireHardwareBackedKeys:
				options.requireHardwareBackedKeys ?? DEFAULT_CONFIG.requireHardwareBackedKeys,
			basePath: (options.basePath ?? DEFAULT_CONFIG.basePath).replace(/\/+$/, ''),
		}
		if (
			!this.config.basePath.startsWith('/') ||
			this.config.basePath.startsWith('//') ||
			/[?#\\]/.test(this.config.basePath)
		) {
			throw new ConfigurationError('Invalid Nebula base path.')
		}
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

	/** Login bypassing the cached session
	 * @returns The newly issued session token.
	 */
	forceLogin(url: string, fetchOptions?: RequestInit): Promise<string> {
		return forceLogin(this.sessions, url, this.config.basePath, fetchOptions)
	}
}
