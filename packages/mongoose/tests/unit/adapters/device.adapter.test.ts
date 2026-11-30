import { beforeAll, describe, expect, it } from 'vitest'

import { DeviceAdapter } from '../../../src/adapters/device.adapter.js'

import { setupMongooseTestContext } from '../../setup/mongoose.js'
import { createDevice } from '../../factories/device.js'

describe('DeviceAdapter', () => {
	const db = setupMongooseTestContext()

	let adapter: DeviceAdapter

	beforeAll(() => {
		adapter = new DeviceAdapter(db.models)
	})

	describe('getDevice', () => {
		it('should return a device by ID', async () => {
			const device = createDevice()

			await db.models.Device.create(device)

			const result = await adapter.getDevice(device.id)

			expect(result).toEqual(device)
		})

		it('should return null when the device does not exist', async () => {
			const result = await adapter.getDevice('non-existent')

			expect(result).toBeNull()
		})

		it('should not include MongoDB _id in the result', async () => {
			await db.models.Device.create(createDevice())

			const result = await adapter.getDevice('device-1')

			expect(result).not.toHaveProperty('_id')
		})
	})

	describe('getDevices', () => {
		it('should return devices belonging to an application', async () => {
			const devices = [
				createDevice({ id: 'device-1', applicationId: 'app-1' }),
				createDevice({ id: 'device-2', applicationId: 'app-1' }),
				createDevice({ id: 'device-3', applicationId: 'app-2' }),
			]

			for (const device of devices) {
				await db.models.Device.create(device)
			}

			const result = await adapter.getDevices('app-1')

			expect(result).toHaveLength(2)
			expect(result.map((device) => device.id)).toEqual(['device-1', 'device-2'])
		})

		it('should return devices sorted by createdAt descending', async () => {
			await db.models.Device.create(
				createDevice({ id: 'device-1', applicationId: 'app-1', createdAt: 1000 }),
			)

			await db.models.Device.create(
				createDevice({ id: 'device-2', applicationId: 'app-1', createdAt: 3000 }),
			)

			await db.models.Device.create(
				createDevice({ id: 'device-3', applicationId: 'app-1', createdAt: 2000 }),
			)

			const result = await adapter.getDevices('app-1')

			expect(result.map((device) => device.id)).toEqual(['device-2', 'device-3', 'device-1'])
		})

		it('should return an empty array when no devices exist', async () => {
			const result = await adapter.getDevices('app-1')

			expect(result).toEqual([])
		})

		it('should not include MongoDB _id in results', async () => {
			await db.models.Device.create(createDevice())

			const result = await adapter.getDevices('app-1')

			expect(result[0]).not.toHaveProperty('_id')
		})
	})

	describe('updateDevice', () => {
		it('should update device properties', async () => {
			await db.models.Device.create(createDevice())

			await adapter.updateDevice('device-1', {
				status: 'revoked',
				lastAuthenticatedAt: 2000,
				info: {
					name: 'Updated Device',
					platform: 'Android',
				},
			})

			const result = await adapter.getDevice('device-1')

			expect(result).toMatchObject({
				id: 'device-1',
				status: 'revoked',
				lastAuthenticatedAt: 2000,
				info: {
					name: 'Updated Device',
					platform: 'Android',
				},
			})
		})

		it('should not allow changing the device ID', async () => {
			await db.models.Device.create(createDevice())

			await adapter.updateDevice('device-1', {
				id: 'device-2',
				status: 'revoked',
			})

			const result = await adapter.getDevice('device-1')

			expect(result?.id).toBe('device-1')
			expect(result?.status).toBe('revoked')
		})

		it('should not modify a device when it does not exist', async () => {
			await expect(
				adapter.updateDevice('non-existent', {
					status: 'revoked',
				}),
			).resolves.toBeUndefined()
		})

		it('should reject invalid device status values', async () => {
			await db.models.Device.create(createDevice())

			await expect(
				adapter.updateDevice('device-1', {
					status: 'invalid' as 'active',
				}),
			).rejects.toThrow()
		})
	})

	describe('deleteDevice', () => {
		it('should delete a device', async () => {
			await db.models.Device.create(createDevice())

			await adapter.deleteDevice('device-1')

			const result = await adapter.getDevice('device-1')

			expect(result).toBeNull()
		})

		it('should not throw when deleting a non-existent device', async () => {
			await expect(adapter.deleteDevice('non-existent')).resolves.toBeUndefined()
		})
	})

	describe('getAllDevices', () => {
		it('should return all devices', async () => {
			const devices = [
				createDevice({ id: 'device-1', applicationId: 'app-1' }),
				createDevice({ id: 'device-2', applicationId: 'app-2' }),
				createDevice({ id: 'device-3', applicationId: 'app-3' }),
			]

			for (const device of devices) {
				await db.models.Device.create(device)
			}

			const result = await adapter.getAllDevices()

			expect(result).toHaveLength(3)
			expect(result.map((device) => device.id)).toEqual(['device-1', 'device-2', 'device-3'])
		})

		it('should return devices sorted by createdAt descending', async () => {
			await db.models.Device.create(createDevice({ id: 'device-1', createdAt: 1000 }))
			await db.models.Device.create(createDevice({ id: 'device-2', createdAt: 3000 }))
			await db.models.Device.create(createDevice({ id: 'device-3', createdAt: 2000 }))

			const result = await adapter.getAllDevices()

			expect(result.map((device) => device.id)).toEqual(['device-2', 'device-3', 'device-1'])
		})

		it('should return an empty array when no devices exist', async () => {
			const result = await adapter.getAllDevices()

			expect(result).toEqual([])
		})

		it('should not include MongoDB _id in results', async () => {
			await db.models.Device.create(createDevice())

			const result = await adapter.getAllDevices()

			expect(result[0]).not.toHaveProperty('_id')
		})
	})
})
