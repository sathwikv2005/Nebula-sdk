import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DeviceService } from '../../../src/services/device.js'
import { DeviceError } from '../../../src/errors/device.js'
import type { StorageAdapter } from '../../../src/storage/adapter.js'
import { createMockStorage, createTestConfig } from '../../fixtures/config.js'

const device = {
	id: 'device-123',
	applicationId: 'application-123',
	publicKey: 'test-public-key',
	algorithm: 'Ed25519',
	info: {},
	status: 'active' as const,
	createdAt: 1_700_000_000_000,
	lastAuthenticatedAt: null,
}

describe('DeviceService', () => {
	let storage: ReturnType<typeof createMockStorage>
	let service: DeviceService

	beforeEach(() => {
		storage = createMockStorage()

		storage.getDevice.mockResolvedValue(device)
		storage.getAllDevices.mockResolvedValue([])
		storage.getDevices.mockResolvedValue([])
		storage.deleteDevice.mockResolvedValue(undefined)
		storage.decrementDeviceCount.mockResolvedValue(undefined)

		service = new DeviceService(createTestConfig(storage))
	})

	describe('get', () => {
		it('should return a device by ID', async () => {
			const result = await service.get(device.id)

			expect(result).toEqual(device)
			expect(storage.getDevice).toHaveBeenCalledWith(device.id)
		})

		it('should throw when the device does not exist', async () => {
			storage.getDevice.mockResolvedValue(null)

			await expect(service.get('unknown-device')).rejects.toThrow(DeviceError)

			expect(storage.getDevice).toHaveBeenCalledWith('unknown-device')
		})

		it('should propagate storage errors', async () => {
			storage.getDevice.mockRejectedValue(new Error('Storage unavailable'))

			await expect(service.get(device.id)).rejects.toThrow('Storage unavailable')
		})
	})

	describe('getAll', () => {
		it('should return all devices', async () => {
			const devices = [device, { ...device, id: 'device-456' }]

			storage.getAllDevices.mockResolvedValue(devices)

			const result = await service.getAll()

			expect(result).toEqual(devices)
			expect(storage.getAllDevices).toHaveBeenCalledOnce()
		})

		it('should return an empty array when no devices exist', async () => {
			storage.getAllDevices.mockResolvedValue([])

			const result = await service.getAll()

			expect(result).toEqual([])
		})

		it('should propagate storage errors', async () => {
			storage.getAllDevices.mockRejectedValue(new Error('Storage unavailable'))

			await expect(service.getAll()).rejects.toThrow('Storage unavailable')
		})
	})

	describe('getDevices', () => {
		it('should return devices belonging to an application', async () => {
			const devices = [device, { ...device, id: 'device-456' }]

			storage.getDevices.mockResolvedValue(devices)

			const result = await service.getDevices(device.applicationId)

			expect(result).toEqual(devices)
			expect(storage.getDevices).toHaveBeenCalledWith(device.applicationId)
		})

		it('should return an empty array when the application has no devices', async () => {
			storage.getDevices.mockResolvedValue([])

			const result = await service.getDevices(device.applicationId)

			expect(result).toEqual([])
		})

		it('should propagate storage errors', async () => {
			storage.getDevices.mockRejectedValue(new Error('Storage unavailable'))

			await expect(service.getDevices(device.applicationId)).rejects.toThrow('Storage unavailable')
		})
	})

	describe('deleteDevice', () => {
		it('should delete a device and decrement its application device count', async () => {
			await service.deleteDevice(device.id)

			expect(storage.getDevice).toHaveBeenCalledWith(device.id)

			expect(storage.deleteDevice).toHaveBeenCalledWith(device.id)
			expect(storage.decrementDeviceCount).toHaveBeenCalledWith(device.applicationId)

			// Ensure deletion happens before decrementing the count.
			const deleteOrder = storage.deleteDevice.mock.invocationCallOrder[0]
			const decrementOrder = storage.decrementDeviceCount.mock.invocationCallOrder[0]

			expect(deleteOrder).toBeLessThan(decrementOrder)
		})

		it('should throw when the device does not exist', async () => {
			storage.getDevice.mockResolvedValue(null)

			await expect(service.deleteDevice('unknown-device')).rejects.toThrow(DeviceError)

			expect(storage.deleteDevice).not.toHaveBeenCalled()
			expect(storage.decrementDeviceCount).not.toHaveBeenCalled()
		})

		it('should not decrement the count if deleting the device fails', async () => {
			storage.deleteDevice.mockRejectedValue(new Error('Deletion failed'))

			await expect(service.deleteDevice(device.id)).rejects.toThrow('Deletion failed')

			expect(storage.decrementDeviceCount).not.toHaveBeenCalled()
		})

		it('should propagate errors when decrementing the device count', async () => {
			storage.decrementDeviceCount.mockRejectedValue(new Error('Count update failed'))

			await expect(service.deleteDevice(device.id)).rejects.toThrow('Count update failed')

			expect(storage.deleteDevice).toHaveBeenCalledWith(device.id)
			expect(storage.decrementDeviceCount).toHaveBeenCalledWith(device.applicationId)
		})

		it('should decrement the count using the device application ID', async () => {
			const anotherDevice = {
				...device,
				id: 'device-789',
				applicationId: 'another-application',
			}

			storage.getDevice.mockResolvedValue(anotherDevice)

			await service.deleteDevice(anotherDevice.id)

			expect(storage.decrementDeviceCount).toHaveBeenCalledWith('another-application')
		})
	})

	describe('revokeDevice', () => {
		it('should revoke an active device', async () => {
			await service.revokeDevice(device.id)

			expect(storage.getDevice).toHaveBeenCalledWith(device.id)
			expect(storage.updateDevice).toHaveBeenCalledWith(device.id, {
				status: 'revoked',
			})
		})

		it('should not update an already revoked device', async () => {
			storage.getDevice.mockResolvedValue({
				...device,
				status: 'revoked',
			})

			await service.revokeDevice(device.id)

			expect(storage.updateDevice).not.toHaveBeenCalled()
		})

		it('should throw when the device does not exist', async () => {
			storage.getDevice.mockResolvedValue(null)

			await expect(service.revokeDevice('unknown-device')).rejects.toThrow(DeviceError)

			expect(storage.updateDevice).not.toHaveBeenCalled()
		})

		it('should propagate errors when updating the device fails', async () => {
			storage.updateDevice.mockRejectedValue(new Error('Update failed'))

			await expect(service.revokeDevice(device.id)).rejects.toThrow('Update failed')
		})

		it('should not modify the application device count', async () => {
			await service.revokeDevice(device.id)

			expect(storage.decrementDeviceCount).not.toHaveBeenCalled()
		})
	})

	describe('restoreDevice', () => {
		it('should restore a revoked device', async () => {
			storage.getDevice.mockResolvedValue({
				...device,
				status: 'revoked',
			})

			await service.restoreDevice(device.id)

			expect(storage.getDevice).toHaveBeenCalledWith(device.id)
			expect(storage.updateDevice).toHaveBeenCalledWith(device.id, {
				status: 'active',
			})
		})

		it('should not update an already active device', async () => {
			await service.restoreDevice(device.id)

			expect(storage.updateDevice).not.toHaveBeenCalled()
		})

		it('should throw when the device does not exist', async () => {
			storage.getDevice.mockResolvedValue(null)

			await expect(service.restoreDevice('unknown-device')).rejects.toThrow(DeviceError)

			expect(storage.updateDevice).not.toHaveBeenCalled()
		})

		it('should propagate errors when updating the device fails', async () => {
			storage.getDevice.mockResolvedValue({
				...device,
				status: 'revoked',
			})

			storage.updateDevice.mockRejectedValue(new Error('Update failed'))

			await expect(service.restoreDevice(device.id)).rejects.toThrow('Update failed')
		})

		it('should not modify the application device count', async () => {
			storage.getDevice.mockResolvedValue({
				...device,
				status: 'revoked',
			})

			await service.restoreDevice(device.id)

			expect(storage.decrementDeviceCount).not.toHaveBeenCalled()
		})

		it('should propagate errors when retrieving the device fails', async () => {
			storage.getDevice.mockRejectedValue(new Error('Storage unavailable'))

			await expect(service.restoreDevice(device.id)).rejects.toThrow('Storage unavailable')

			expect(storage.updateDevice).not.toHaveBeenCalled()
		})
	})
})
