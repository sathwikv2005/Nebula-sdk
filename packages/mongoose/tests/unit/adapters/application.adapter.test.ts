import { beforeAll, describe, expect, it, vi } from 'vitest'

import { ApplicationAdapter } from '../../../src/adapters/application.adapter.js'

import { setupMongooseTestContext } from '../../setup/mongoose.js'
import { createApplication } from '../../factories/application.js'

describe('ApplicationAdapter', () => {
	const db = setupMongooseTestContext()

	let adapter: ApplicationAdapter

	beforeAll(() => {
		adapter = new ApplicationAdapter(db.models)
	})

	describe('createApplication', () => {
		it('should create an application', async () => {
			const application = createApplication()

			await adapter.createApplication(application)

			const result = await adapter.getApplication(application.id)

			expect(result).toEqual(application)
		})

		it('should reject duplicate application IDs', async () => {
			const application = createApplication()

			await adapter.createApplication(application)

			await expect(adapter.createApplication(application)).rejects.toThrow()
		})
	})

	describe('getApplication', () => {
		it('should return an application by ID', async () => {
			const application = createApplication()

			await adapter.createApplication(application)

			const result = await adapter.getApplication(application.id)

			expect(result).toEqual(application)
		})

		it('should return null when the application does not exist', async () => {
			const result = await adapter.getApplication('non-existent')

			expect(result).toBeNull()
		})

		it('should not include MongoDB _id in the result', async () => {
			await adapter.createApplication(createApplication())

			const result = await adapter.getApplication('app-1')

			expect(result).not.toHaveProperty('_id')
		})
	})

	describe('getApplications', () => {
		it('should return all applications', async () => {
			const applications = [
				createApplication({ id: 'app-1' }),
				createApplication({ id: 'app-2' }),
				createApplication({ id: 'app-3' }),
			]

			for (const application of applications) {
				await adapter.createApplication(application)
			}

			const result = await adapter.getApplications()

			expect(result).toHaveLength(3)
			expect(result.map((app) => app.id)).toEqual(['app-1', 'app-2', 'app-3'])
		})

		it('should return applications sorted by createdAt descending', async () => {
			await adapter.createApplication(createApplication({ id: 'app-1', createdAt: 1000 }))

			await adapter.createApplication(createApplication({ id: 'app-2', createdAt: 3000 }))

			await adapter.createApplication(createApplication({ id: 'app-3', createdAt: 2000 }))

			const result = await adapter.getApplications()

			expect(result.map((app) => app.id)).toEqual(['app-2', 'app-3', 'app-1'])
		})

		it('should return an empty array when no applications exist', async () => {
			const result = await adapter.getApplications()

			expect(result).toEqual([])
		})

		it('should not include MongoDB _id in results', async () => {
			await adapter.createApplication(createApplication())

			const result = await adapter.getApplications()

			expect(result[0]).not.toHaveProperty('_id')
		})
	})

	describe('updateApplication', () => {
		it('should update application properties', async () => {
			await adapter.createApplication(createApplication())

			await adapter.updateApplication('app-1', {
				name: 'Updated Application',
				deviceCount: 5,
				updatedAt: 2000,
			})

			const result = await adapter.getApplication('app-1')

			expect(result).toMatchObject({
				id: 'app-1',
				name: 'Updated Application',
				deviceCount: 5,
				updatedAt: 2000,
			})
		})

		it('should not allow changing the application ID', async () => {
			await adapter.createApplication(createApplication())

			await adapter.updateApplication('app-1', {
				id: 'app-2',
				name: 'Updated Application',
			})

			const result = await adapter.getApplication('app-1')

			expect(result?.id).toBe('app-1')
			expect(result?.name).toBe('Updated Application')
		})

		it('should not modify an application when it does not exist', async () => {
			await expect(
				adapter.updateApplication('non-existent', {
					name: 'Updated Application',
				}),
			).resolves.toBeUndefined()
		})

		it('should reject invalid deviceCount values', async () => {
			await adapter.createApplication(createApplication())

			await expect(
				adapter.updateApplication('app-1', {
					deviceCount: -1,
				}),
			).rejects.toThrow()
		})
	})

	describe('deleteApplication', () => {
		it('should delete an application', async () => {
			await adapter.createApplication(createApplication())

			await adapter.deleteApplication('app-1')

			const result = await adapter.getApplication('app-1')

			expect(result).toBeNull()
		})

		it('should not throw when deleting a non-existent application', async () => {
			await expect(adapter.deleteApplication('non-existent')).resolves.toBeUndefined()
		})
	})

	describe('decrementDeviceCount', () => {
		it('should decrement the device count', async () => {
			await adapter.createApplication(createApplication({ deviceCount: 5 }))

			await adapter.decrementDeviceCount('app-1')

			const result = await adapter.getApplication('app-1')

			expect(result?.deviceCount).toBe(4)
		})

		it('should not decrement device count below zero', async () => {
			await adapter.createApplication(createApplication({ deviceCount: 0 }))

			await adapter.decrementDeviceCount('app-1')

			const result = await adapter.getApplication('app-1')

			expect(result?.deviceCount).toBe(0)
		})

		it('should not throw when the application does not exist', async () => {
			await expect(adapter.decrementDeviceCount('non-existent')).resolves.toBeUndefined()
		})
	})
})
