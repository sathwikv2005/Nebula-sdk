import type { Nebula as CoreNebula } from '@nebula-sdk/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createApplicationRouter } from '../../src/router/applications.js'
import { defaultErrorHandler } from '../../src/middleware/error-handler.js'
import { NebulaExpressErrorCode } from '../../src/errors/errorCode.js'

import { createTestApp, createTestClient } from '../fixtures/app.js'
import { expectErrorResponse } from '../fixtures/assertions.js'

const ROUTE_PREFIX = '/_nebula/applications'
const APPLICATION_ID = 'application-123'

const application = {
	id: APPLICATION_ID,
	name: 'Test Application',
	createdAt: 1_700_000_000_000,
}

const createPayload = {
	name: 'Test Application',
}

const updatePayload = {
	name: 'Updated Application',
}

describe('Application router', () => {
	const create = vi.fn()
	const getAll = vi.fn()
	const get = vi.fn()
	const update = vi.fn()
	const remove = vi.fn()

	let client: ReturnType<typeof createTestClient>

	beforeEach(() => {
		vi.resetAllMocks()

		create.mockResolvedValue(application)
		getAll.mockResolvedValue([application])
		get.mockResolvedValue(application)
		update.mockResolvedValue({
			...application,
			...updatePayload,
		})
		remove.mockResolvedValue(undefined)

		const core = {
			application: {
				create,
				getAll,
				get,
				update,
				delete: remove,
			},
		} as unknown as CoreNebula

		const app = createTestApp()

		app.use(ROUTE_PREFIX, createApplicationRouter(core))
		app.use(defaultErrorHandler)

		client = createTestClient(app)
	})

	afterEach(() => {
		vi.restoreAllMocks()
	})

	describe('POST /', () => {
		it('should create an application', async () => {
			const response = await client.post(ROUTE_PREFIX).send(createPayload)

			expect(response.status).toBe(201)
			expect(response.body).toEqual({
				success: true,
				data: application,
			})

			expect(create).toHaveBeenCalledExactlyOnceWith(createPayload)
		})

		it('should forward the request body to the application service', async () => {
			const payload = {
				name: 'Another Application',
				description: 'Test description',
			}

			const response = await client.post(ROUTE_PREFIX).send(payload)

			expect(response.status).toBe(201)
			expect(create).toHaveBeenCalledExactlyOnceWith(payload)
		})

		it('should forward application creation errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			create.mockRejectedValueOnce(new Error('Application creation failed'))

			const response = await client.post(ROUTE_PREFIX).send(createPayload)

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)
		})
	})

	describe('GET /', () => {
		it('should return all applications', async () => {
			const applications = [
				application,
				{
					...application,
					id: 'application-456',
					name: 'Second Application',
				},
			]

			getAll.mockResolvedValueOnce(applications)

			const response = await client.get(ROUTE_PREFIX)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				data: applications,
			})

			expect(getAll).toHaveBeenCalledExactlyOnceWith()
		})

		it('should return an empty array when no applications exist', async () => {
			getAll.mockResolvedValueOnce([])

			const response = await client.get(ROUTE_PREFIX)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				data: [],
			})

			expect(getAll).toHaveBeenCalledExactlyOnceWith()
		})

		it('should forward application retrieval errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			getAll.mockRejectedValueOnce(new Error('Application retrieval failed'))

			const response = await client.get(ROUTE_PREFIX)

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)
		})
	})

	describe('GET /:id', () => {
		it('should return an application by ID', async () => {
			const response = await client.get(`${ROUTE_PREFIX}/${APPLICATION_ID}`)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				data: application,
			})

			expect(get).toHaveBeenCalledExactlyOnceWith(APPLICATION_ID)
		})

		it('should forward the requested application ID to the service', async () => {
			const applicationId = 'another-application'

			const response = await client.get(`${ROUTE_PREFIX}/${applicationId}`)

			expect(response.status).toBe(200)
			expect(get).toHaveBeenCalledExactlyOnceWith(applicationId)
		})

		it('should forward application retrieval errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			get.mockRejectedValueOnce(new Error('Application retrieval failed'))

			const response = await client.get(`${ROUTE_PREFIX}/${APPLICATION_ID}`)

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)
		})
	})

	describe('PATCH /:id', () => {
		it('should update an application', async () => {
			const response = await client.patch(`${ROUTE_PREFIX}/${APPLICATION_ID}`).send(updatePayload)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
				data: {
					...application,
					...updatePayload,
				},
			})

			expect(update).toHaveBeenCalledExactlyOnceWith(APPLICATION_ID, updatePayload)
		})

		it('should forward the application ID and request body to the service', async () => {
			const applicationId = 'another-application'

			const payload = {
				name: 'Another Name',
				description: 'Updated description',
			}

			const response = await client.patch(`${ROUTE_PREFIX}/${applicationId}`).send(payload)

			expect(response.status).toBe(200)
			expect(update).toHaveBeenCalledExactlyOnceWith(applicationId, payload)
		})

		it('should forward application update errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			update.mockRejectedValueOnce(new Error('Application update failed'))

			const response = await client.patch(`${ROUTE_PREFIX}/${APPLICATION_ID}`).send(updatePayload)

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)
		})

		it('should return 404 when the application ID is missing', async () => {
			const response = await client.patch(ROUTE_PREFIX).send(updatePayload)

			expect(response.status).toBe(404)
			expect(update).not.toHaveBeenCalled()
		})
	})

	describe('DELETE /:id', () => {
		it('should delete an application', async () => {
			const response = await client.delete(`${ROUTE_PREFIX}/${APPLICATION_ID}`)

			expect(response.status).toBe(200)
			expect(response.body).toEqual({
				success: true,
			})

			expect(remove).toHaveBeenCalledExactlyOnceWith(APPLICATION_ID)
		})

		it('should forward the requested application ID to the service', async () => {
			const applicationId = 'another-application'

			const response = await client.delete(`${ROUTE_PREFIX}/${applicationId}`)

			expect(response.status).toBe(200)
			expect(remove).toHaveBeenCalledExactlyOnceWith(applicationId)
		})

		it('should forward application deletion errors to the error handler', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})

			remove.mockRejectedValueOnce(new Error('Application deletion failed'))

			const response = await client.delete(`${ROUTE_PREFIX}/${APPLICATION_ID}`)

			expectErrorResponse(
				response,
				500,
				NebulaExpressErrorCode.INTERNAL_SERVER_ERROR,
				'An unexpected error occurred',
			)
		})

		it('should return 404 when the application ID is missing', async () => {
			const response = await client.delete(ROUTE_PREFIX)

			expect(response.status).toBe(404)
			expect(remove).not.toHaveBeenCalled()
		})
	})
})
