import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApplicationService } from '../../../src/services/application.js'
import { ApplicationError } from '../../../src/errors/application.js'
import type { Application } from '../../../src/types/application.js'
import { createMockStorage, createTestConfig } from '../../fixtures/config.js'

function createApplication(overrides: Partial<Application> = {}): Application {
	return {
		id: 'test-application-id',
		name: 'Test Application',
		deviceCount: 0,
		createdAt: 1_700_000_000_000,
		updatedAt: 1_700_000_000_000,
		...overrides,
	}
}

describe('ApplicationService', () => {
	let storage: ReturnType<typeof createMockStorage>
	let service: ApplicationService

	beforeEach(() => {
		storage = createMockStorage()
		service = new ApplicationService(createTestConfig(storage))
	})

	describe('create', () => {
		it('should create an application', async () => {
			const application = await service.create({
				name: 'Test Application',
			})

			expect(application).toMatchObject({
				name: 'Test Application',
				deviceCount: 0,
			})

			expect(application.id).toEqual(expect.any(String))
			expect(application.createdAt).toEqual(expect.any(Number))
			expect(application.updatedAt).toBe(application.createdAt)

			expect(storage.createApplication).toHaveBeenCalledOnce()
			expect(storage.createApplication).toHaveBeenCalledWith(application)
		})

		it('should trim whitespace from application names', async () => {
			const application = await service.create({
				name: '  Test Application  ',
			})

			expect(application.name).toBe('Test Application')
		})

		it.each(['', ' ', '   ', '\t\n'])(
			'should reject an empty application name: %j',
			async (name) => {
				await expect(service.create({ name })).rejects.toThrow(ApplicationError)

				expect(storage.createApplication).not.toHaveBeenCalled()
			},
		)

		it('should generate unique IDs for different applications', async () => {
			const first = await service.create({ name: 'First' })
			const second = await service.create({ name: 'Second' })

			expect(first.id).not.toBe(second.id)
		})

		it('should propagate storage errors', async () => {
			storage.createApplication.mockRejectedValue(new Error('Storage failure'))

			await expect(service.create({ name: 'Test Application' })).rejects.toThrow('Storage failure')
		})
	})

	describe('get', () => {
		it('should return an existing application', async () => {
			const application = createApplication()

			storage.getApplication.mockResolvedValue(application)

			await expect(service.get(application.id)).resolves.toEqual(application)

			expect(storage.getApplication).toHaveBeenCalledWith(application.id)
		})

		it('should throw when the application does not exist', async () => {
			storage.getApplication.mockResolvedValue(null)

			await expect(service.get('unknown-id')).rejects.toThrow(ApplicationError)
			await expect(service.get('unknown-id')).rejects.toThrow('Application not found')
		})

		it('should propagate storage errors', async () => {
			storage.getApplication.mockRejectedValue(new Error('Database unavailable'))

			await expect(service.get('test-id')).rejects.toThrow('Database unavailable')
		})
	})

	describe('getAll', () => {
		it('should return all applications', async () => {
			const applications = [
				createApplication(),
				createApplication({
					id: 'another-application-id',
					name: 'Another Application',
				}),
			]

			storage.getApplications.mockResolvedValue(applications)

			await expect(service.getAll()).resolves.toEqual(applications)

			expect(storage.getApplications).toHaveBeenCalledOnce()
		})

		it('should return an empty array when no applications exist', async () => {
			storage.getApplications.mockResolvedValue([])

			await expect(service.getAll()).resolves.toEqual([])
		})

		it('should propagate storage errors', async () => {
			storage.getApplications.mockRejectedValue(new Error('Database unavailable'))

			await expect(service.getAll()).rejects.toThrow('Database unavailable')
		})
	})

	describe('update', () => {
		it('should update an application name', async () => {
			const original = createApplication()
			const updated = createApplication({
				name: 'Updated Application',
				updatedAt: original.updatedAt + 1,
			})

			storage.getApplication.mockResolvedValueOnce(original).mockResolvedValueOnce(updated)

			vi.spyOn(Date, 'now').mockReturnValue(updated.updatedAt)

			const result = await service.update(original.id, {
				name: 'Updated Application',
			})

			expect(storage.updateApplication).toHaveBeenCalledOnce()
			expect(storage.updateApplication).toHaveBeenCalledWith(original.id, {
				name: 'Updated Application',
				updatedAt: updated.updatedAt,
			})

			expect(result).toEqual(updated)
		})

		it('should trim whitespace from updated names', async () => {
			const original = createApplication()
			const updated = createApplication({
				name: 'Updated Application',
			})

			storage.getApplication.mockResolvedValueOnce(original).mockResolvedValueOnce(updated)

			await service.update(original.id, {
				name: '  Updated Application  ',
			})

			expect(storage.updateApplication).toHaveBeenCalledWith(
				original.id,
				expect.objectContaining({
					name: 'Updated Application',
				}),
			)
		})

		it('should reject an empty updated name', async () => {
			const application = createApplication()

			storage.getApplication.mockResolvedValue(application)

			await expect(service.update(application.id, { name: '   ' })).rejects.toThrow(
				'Application name cannot be empty',
			)

			expect(storage.updateApplication).not.toHaveBeenCalled()
		})

		it('should not update storage when no fields are provided', async () => {
			const application = createApplication()

			storage.getApplication.mockResolvedValue(application)

			const result = await service.update(application.id, {})

			expect(result).toEqual(application)
			expect(storage.updateApplication).not.toHaveBeenCalled()
		})

		it('should not update storage when name is undefined', async () => {
			const application = createApplication()

			storage.getApplication.mockResolvedValue(application)

			await service.update(application.id, {
				name: undefined,
			})

			expect(storage.updateApplication).not.toHaveBeenCalled()
		})

		it('should reject updates for a nonexistent application', async () => {
			storage.getApplication.mockResolvedValue(null)

			await expect(service.update('unknown-id', { name: 'Updated' })).rejects.toThrow(
				'Application not found',
			)

			expect(storage.updateApplication).not.toHaveBeenCalled()
		})

		it('should propagate storage update errors', async () => {
			const application = createApplication()

			storage.getApplication.mockResolvedValue(application)
			storage.updateApplication.mockRejectedValue(new Error('Update failed'))

			await expect(service.update(application.id, { name: 'Updated' })).rejects.toThrow(
				'Update failed',
			)
		})
	})

	describe('delete', () => {
		it('should delete an application without registered devices', async () => {
			const application = createApplication({
				deviceCount: 0,
			})

			storage.getApplication.mockResolvedValue(application)

			await expect(service.delete(application.id)).resolves.toBeUndefined()

			expect(storage.deleteApplication).toHaveBeenCalledOnce()
			expect(storage.deleteApplication).toHaveBeenCalledWith(application.id)
		})

		it('should reject deletion when devices are registered', async () => {
			const application = createApplication({
				deviceCount: 2,
			})

			storage.getApplication.mockResolvedValue(application)

			await expect(service.delete(application.id)).rejects.toThrow(
				'Cannot delete application while it has registered devices',
			)

			expect(storage.deleteApplication).not.toHaveBeenCalled()
		})

		it('should reject deletion when the application does not exist', async () => {
			storage.getApplication.mockResolvedValue(null)

			await expect(service.delete('unknown-id')).rejects.toThrow('Application not found')

			expect(storage.deleteApplication).not.toHaveBeenCalled()
		})

		it('should propagate storage deletion errors', async () => {
			const application = createApplication()

			storage.getApplication.mockResolvedValue(application)
			storage.deleteApplication.mockRejectedValue(new Error('Deletion failed'))

			await expect(service.delete(application.id)).rejects.toThrow('Deletion failed')
		})
	})
})
