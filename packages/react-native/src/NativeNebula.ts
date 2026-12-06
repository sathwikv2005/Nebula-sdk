import { TurboModuleRegistry, type TurboModule, type CodegenTypes } from 'react-native'

export interface Spec extends TurboModule {
	// keyManager
	generateKey(alias: string): Promise<string>
	getPublicKey(alias: string): Promise<string | null>
	sign(alias: string, data: string): Promise<string>
	deleteKey(alias: string): Promise<boolean>
	hasKey(alias: string): Promise<boolean>
	isHardwareBacked(alias: string): Promise<boolean>

	// storage
	setItem(key: string, value: string): Promise<void>
	getItem(key: string): Promise<string | null>
	removeItem(key: string): Promise<void>
	hasItem(key: string): Promise<boolean>

	// crypto util
	randomInt(min: number, max: number): Promise<number>
	randomBytes(length: number): Promise<string>
	randomUUID(): Promise<string>
	sha256(data: string): Promise<string>

	// device info
	getDeviceInfo(): Promise<CodegenTypes.UnsafeObject>
}

export default TurboModuleRegistry.getEnforcing<Spec>('Nebula')
