import { getKeyAlias, sign } from './crypto/keys'
import { ConfigurationError } from './errors/configuration'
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

	async sign(domain: string, message: string): Promise<string> {
		return sign(getKeyAlias(domain), message)
	}
}
