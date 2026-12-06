import NativeNebula from '../NativeNebula'
import { getOrigin } from '../util/url'

export function generateKey(alias: string): Promise<string> {
	return NativeNebula.generateKey(alias)
}

export function getPublicKey(alias: string): Promise<string | null> {
	return NativeNebula.getPublicKey(alias)
}

export function sign(alias: string, message: string): Promise<string> {
	return NativeNebula.sign(alias, message)
}

export function keyExists(alias: string): Promise<boolean> {
	return NativeNebula.hasKey(alias)
}

export function deleteKey(alias: string): Promise<boolean> {
	return NativeNebula.deleteKey(alias)
}

export async function isHardwareBacked(alias: string): Promise<boolean> {
	if (!(await keyExists(alias))) {
		return false
	}
	return NativeNebula.isHardwareBacked(alias)
}

export function getKeyAlias(identity: string): string {
	if (!identity.trim()) {
		throw new TypeError('Device identity cannot be empty.')
	}

	if (/^https?:\/\//i.test(identity)) {
		return `domain:${getOrigin(identity)}`
	}

	return `custom:${identity}`
}
