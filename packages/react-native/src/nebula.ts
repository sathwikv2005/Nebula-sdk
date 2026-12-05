import { sign } from './crypto/keys'
import { ConfigurationError } from './errors/configuration'
import type { NebulaReactNativeOptions } from './types/config'

export class Nebula {
	constructor(private readonly conifg: NebulaReactNativeOptions) {
		if (!conifg.domain?.trim()) {
			throw new ConfigurationError('A nebula domain must be provided.')
		}
	}

	async sign(message: string): Promise<string> {
		return sign(this.conifg.domain, message)
	}
}
