import NativeNebula from '../NativeNebula'
import { NebulaError } from '../errors'
import type { DeviceCredentials, DeviceInfo } from '../types/device'

function getDeviceStorageKey(keyAlias: string): string {
	return `device:${keyAlias}`
}

export async function getDeviceInfo(): Promise<DeviceInfo> {
	return (await NativeNebula.getDeviceInfo()) as DeviceInfo
}

export async function getDevice(keyAlias: string): Promise<DeviceCredentials | null> {
	const storedDevice = await NativeNebula.getItem(getDeviceStorageKey(keyAlias))

	if (storedDevice === null) {
		return null
	}

	try {
		const device: DeviceCredentials = JSON.parse(storedDevice)

		if (!device || typeof device.deviceId !== 'string' || !device.deviceId.trim()) {
			throw new Error('Invalid device credentials.')
		}

		return device
	} catch (error) {
		throw new NebulaError('Stored device credentials are invalid.', {
			cause: error,
		})
	}
}

export async function setDevice(keyAlias: string, device: DeviceCredentials): Promise<void> {
	await NativeNebula.setItem(getDeviceStorageKey(keyAlias), JSON.stringify(device))
}

export async function removeDevice(keyAlias: string): Promise<void> {
	await NativeNebula.removeItem(getDeviceStorageKey(keyAlias))
}

export async function hasDevice(keyAlias: string): Promise<boolean> {
	return (await getDevice(keyAlias)) !== null
}
