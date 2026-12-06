import NativeNebula from '../NativeNebula'
import type { DeviceInfo } from '../types/device'

export async function getDeviceInfo(): Promise<DeviceInfo> {
	return (await NativeNebula.getDeviceInfo()) as DeviceInfo
}
