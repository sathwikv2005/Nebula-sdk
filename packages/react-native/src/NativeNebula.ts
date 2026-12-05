import { TurboModuleRegistry, type TurboModule } from 'react-native'

export interface Spec extends TurboModule {
	generateKey(alias: string): Promise<string>
	getPublicKey(alias: string): Promise<string | null>
	sign(alias: string, data: string): Promise<string>
	deleteKey(alias: string): Promise<boolean>
	hasKey(alias: string): Promise<boolean>
	isHardwareBacked(alias: string): Promise<boolean>
}

export default TurboModuleRegistry.getEnforcing<Spec>('Nebula')
