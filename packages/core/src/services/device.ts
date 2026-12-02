import { DeviceError } from '../errors/device.js'

import type { NebulaConfig } from '../types/config.js'
import type { Device } from '../types/device.js'

const SERVICE_NAME = 'device'

export class DeviceService {
	constructor(private readonly config: NebulaConfig) {}

	async get(deviceId: string): Promise<Device> {
		const device = await this.config.storage.getDevice(deviceId)

		if (!device) {
			throw new DeviceError('Device not found')
		}

		return device
	}

	async getAll(): Promise<Device[]> {
		const devices = await this.config.storage.getAllDevices()
		return devices
	}

	async getDevices(applicationId: string): Promise<Device[]> {
		const devices = await this.config.storage.getDevices(applicationId)

		return devices
	}

	async deleteDevice(deviceId: string): Promise<void> {
		const device = await this.config.storage.getDevice(deviceId)

		if (!device) {
			throw new DeviceError('Device not found')
		}

		await this.config.storage.deleteDevice(deviceId)
		await this.config.storage.decrementDeviceCount(device.applicationId)

		await this.config.logger?.write({
			level: 'warn',
			service: SERVICE_NAME,
			event: 'device.deleted',
			message: 'A device was deleted.',
			metadata: {
				deviceId,
				deviceName: device.info.name,
				applicationId: device.applicationId,
			},
		})
	}

	async revokeDevice(deviceId: string): Promise<void> {
		const device = await this.config.storage.getDevice(deviceId)

		if (!device) {
			throw new DeviceError('Device not found')
		}

		if (device.status === 'revoked') {
			return
		}

		await this.config.storage.updateDevice(deviceId, {
			status: 'revoked',
		})

		await this.config.logger?.write({
			level: 'warn',
			service: SERVICE_NAME,
			event: 'device.revoked',
			message: 'A device was revoked.',
			metadata: {
				deviceId,
				deviceName: device.info.name,
				applicationId: device.applicationId,
			},
		})
	}

	async restoreDevice(deviceId: string): Promise<void> {
		const device = await this.config.storage.getDevice(deviceId)

		if (!device) {
			throw new DeviceError('Device not found')
		}

		if (device.status === 'active') {
			return
		}

		await this.config.storage.updateDevice(deviceId, {
			status: 'active',
		})

		await this.config.logger?.write({
			level: 'info',
			service: SERVICE_NAME,
			event: 'device.restored',
			message: 'A device was restored.',
			metadata: {
				deviceId,
				deviceName: device.info.name,
				applicationId: device.applicationId,
			},
		})
	}
}
