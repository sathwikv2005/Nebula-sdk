import { beforeAll, describe, expect, it } from 'vitest'

import { EnrollmentAdapter } from '../../../src/adapters/enrollment.adapter.js'

import { setupMongooseTestContext } from '../../setup/mongoose.js'
import { createApplication } from '../../factories/application.js'
import { createEnrollment } from '../../factories/enrollment.js'

describe('EnrollmentAdapter', () => {
	const db = setupMongooseTestContext()

	let adapter: EnrollmentAdapter

	beforeAll(() => {
		adapter = new EnrollmentAdapter(db.models)
	})

	describe('getEnrollmentWindow', () => {
		it('should return the active enrollment window', async () => {
			const expiresAt = Date.now() + 60_000

			await db.models.EnrollmentState.create({
				id: 'global',
				expiresAt: new Date(expiresAt),
				enabledAt: Date.now(),
				requestId: null,
			})

			const result = await adapter.getEnrollmentWindow()

			expect(result).toEqual({
				expiresAt,
			})
		})

		it('should return null when no enrollment window exists', async () => {
			const result = await adapter.getEnrollmentWindow()

			expect(result).toBeNull()
		})

		it('should return null when the enrollment window has expired', async () => {
			await db.models.EnrollmentState.create({
				id: 'global',
				expiresAt: new Date(Date.now() - 1000),
				enabledAt: Date.now() - 60_000,
				requestId: null,
			})

			const result = await adapter.getEnrollmentWindow()

			expect(result).toBeNull()
		})

		it('should return null when expiresAt is null', async () => {
			await db.models.EnrollmentState.create({
				id: 'global',
				expiresAt: null,
				enabledAt: null,
				requestId: null,
			})

			const result = await adapter.getEnrollmentWindow()

			expect(result).toBeNull()
		})
	})

	describe('enableEnrollment', () => {
		it('should create an enrollment window', async () => {
			const now = Date.now()
			const expiresAt = now + 60_000

			const result = await adapter.enableEnrollment(expiresAt, now)

			expect(result).toBe(true)

			const state = await db.models.EnrollmentState.findOne({
				id: 'global',
			}).lean()

			expect(state?.expiresAt?.getTime()).toBe(expiresAt)
			expect(state?.enabledAt).toBe(now)
			expect(state?.requestId).toBeNull()
		})

		it('should update an existing enrollment window', async () => {
			await adapter.enableEnrollment(Date.now() + 30_000, Date.now())

			const now = Date.now()
			const expiresAt = now + 120_000

			await adapter.enableEnrollment(expiresAt, now)

			const state = await db.models.EnrollmentState.findOne({
				id: 'global',
			}).lean()

			expect(state?.expiresAt?.getTime()).toBe(expiresAt)
			expect(state?.enabledAt).toBe(now)
		})

		it('should reject a previous pending enrollment request', async () => {
			const enrollment = createEnrollment()

			await db.models.Enrollment.create({
				...enrollment,
				expiresAt: new Date(enrollment.expiresAt),
			})

			await db.models.EnrollmentState.create({
				id: 'global',
				expiresAt: new Date(Date.now() + 60_000),
				enabledAt: Date.now(),
				requestId: enrollment.id,
			})

			await adapter.enableEnrollment(Date.now() + 120_000, Date.now())

			const result = await db.models.Enrollment.findOne({
				id: enrollment.id,
			}).lean()

			expect(result?.status).toBe('rejected')
		})

		it('should not change an already rejected enrollment request', async () => {
			const enrollment = createEnrollment({
				status: 'rejected',
			})

			await db.models.Enrollment.create({
				...enrollment,
				expiresAt: new Date(enrollment.expiresAt),
			})

			await db.models.EnrollmentState.create({
				id: 'global',
				expiresAt: new Date(Date.now() + 60_000),
				enabledAt: Date.now(),
				requestId: enrollment.id,
			})

			await adapter.enableEnrollment(Date.now() + 120_000, Date.now())

			const result = await db.models.Enrollment.findOne({
				id: enrollment.id,
			}).lean()

			expect(result?.status).toBe('rejected')
		})
	})

	describe('disableEnrollment', () => {
		it('should disable an enrollment window', async () => {
			await adapter.enableEnrollment(Date.now() + 60_000, Date.now())

			await adapter.disableEnrollment()

			const state = await db.models.EnrollmentState.findOne({
				id: 'global',
			}).lean()

			expect(state?.expiresAt).toBeNull()
			expect(state?.enabledAt).toBeNull()
			expect(state?.requestId).toBeNull()
		})

		it('should reject a pending enrollment request', async () => {
			const enrollment = createEnrollment()

			await db.models.Enrollment.create({
				...enrollment,
				expiresAt: new Date(enrollment.expiresAt),
			})

			await db.models.EnrollmentState.create({
				id: 'global',
				expiresAt: new Date(Date.now() + 60_000),
				enabledAt: Date.now(),
				requestId: enrollment.id,
			})

			await adapter.disableEnrollment()

			const result = await db.models.Enrollment.findOne({
				id: enrollment.id,
			}).lean()

			expect(result?.status).toBe('rejected')
		})

		it('should not throw when no enrollment window exists', async () => {
			await expect(adapter.disableEnrollment()).resolves.toBeUndefined()
		})

		it('should not modify an unrelated enrollment request', async () => {
			const enrollment = createEnrollment()

			await db.models.Enrollment.create({
				...enrollment,
				expiresAt: new Date(enrollment.expiresAt),
			})

			await adapter.disableEnrollment()

			const result = await db.models.Enrollment.findOne({
				id: enrollment.id,
			}).lean()

			expect(result?.status).toBe('pending')
		})
	})

	describe('createEnrollmentRequest', () => {
		it('should create an enrollment request', async () => {
			const now = Date.now()
			const enrollment = createEnrollment({
				createdAt: now,
				expiresAt: now + 60_000,
			})

			await adapter.enableEnrollment(now + 120_000, now)

			const result = await adapter.createEnrollmentRequest(enrollment, now)

			expect(result).toBe(true)

			const created = await db.models.Enrollment.findOne({
				id: enrollment.id,
			}).lean()

			expect(created).toMatchObject({
				id: enrollment.id,
				deviceId: enrollment.deviceId,
				codeHash: enrollment.codeHash,
				publicKey: enrollment.publicKey,
				status: 'pending',
			})

			expect(created?.expiresAt.getTime()).toBe(enrollment.expiresAt)
		})

		it('should claim the enrollment window', async () => {
			const now = Date.now()
			const enrollment = createEnrollment()

			await adapter.enableEnrollment(now + 120_000, now)

			await adapter.createEnrollmentRequest(enrollment, now)

			const state = await db.models.EnrollmentState.findOne({
				id: 'global',
			}).lean()

			expect(state?.requestId).toBe(enrollment.id)
		})

		it('should return false when no enrollment window exists', async () => {
			const result = await adapter.createEnrollmentRequest(createEnrollment(), Date.now())

			expect(result).toBe(false)
		})

		it('should return false when the enrollment window has expired', async () => {
			const now = Date.now()

			await adapter.enableEnrollment(now - 1000, now - 2000)

			const result = await adapter.createEnrollmentRequest(createEnrollment(), now)

			expect(result).toBe(false)
		})

		it('should return false when the enrollment window is already claimed', async () => {
			const now = Date.now()

			await adapter.enableEnrollment(now + 60_000, now)

			await adapter.createEnrollmentRequest(createEnrollment(), now)

			const result = await adapter.createEnrollmentRequest(createEnrollment(), now)

			expect(result).toBe(false)
		})

		it('should not create a request when the window is already claimed', async () => {
			const now = Date.now()

			await adapter.enableEnrollment(now + 60_000, now)

			const first = createEnrollment()
			const second = createEnrollment()

			await adapter.createEnrollmentRequest(first, now)

			const result = await adapter.createEnrollmentRequest(second, now)

			expect(result).toBe(false)

			const secondRequest = await db.models.Enrollment.findOne({
				id: second.id,
			})

			expect(secondRequest).toBeNull()
		})
	})

	describe('approveEnrollment', () => {
		it('should approve an enrollment request and create a device', async () => {
			const now = Date.now()
			const enrollment = createEnrollment({
				createdAt: now,
				expiresAt: now + 60_000,
			})

			await db.models.Application.create(createApplication())

			await adapter.enableEnrollment(now + 120_000, now)
			await adapter.createEnrollmentRequest(enrollment, now)

			const result = await adapter.approveEnrollment(
				enrollment.codeHash,
				enrollment.id,
				'app-1',
				now,
			)

			expect(result).toMatchObject({
				id: enrollment.deviceId,
				applicationId: 'app-1',
				publicKey: enrollment.publicKey,
				info: enrollment.info,
				status: 'active',
				createdAt: now,
				lastAuthenticatedAt: null,
			})

			expect(result).not.toHaveProperty('_id')

			const savedEnrollment = await db.models.Enrollment.findOne({
				id: enrollment.id,
			}).lean()

			expect(savedEnrollment?.status).toBe('approved')

			const state = await db.models.EnrollmentState.findOne({
				id: 'global',
			}).lean()

			expect(state?.expiresAt).toBeNull()
			expect(state?.requestId).toBeNull()
		})

		it('should return null when the application does not exist', async () => {
			const now = Date.now()
			const enrollment = createEnrollment()

			await adapter.enableEnrollment(now + 120_000, now)
			await adapter.createEnrollmentRequest(enrollment, now)

			const result = await adapter.approveEnrollment(
				enrollment.codeHash,
				enrollment.id,
				'non-existent',
				now,
			)

			expect(result).toBeNull()
		})

		it('should return null when the enrollment window does not exist', async () => {
			const now = Date.now()
			const enrollment = createEnrollment()

			await db.models.Application.create(createApplication())

			const result = await adapter.approveEnrollment(
				enrollment.codeHash,
				enrollment.id,
				'app-1',
				now,
			)

			expect(result).toBeNull()
		})

		it('should return null when the request does not own the enrollment window', async () => {
			const now = Date.now()
			const enrollment = createEnrollment()

			await db.models.Application.create(createApplication())
			await adapter.enableEnrollment(now + 120_000, now)

			const result = await adapter.approveEnrollment(
				enrollment.codeHash,
				enrollment.id,
				'app-1',
				now,
			)

			expect(result).toBeNull()
		})

		it('should return null when the code hash is incorrect', async () => {
			const now = Date.now()
			const enrollment = createEnrollment()

			await db.models.Application.create(createApplication())
			await adapter.enableEnrollment(now + 120_000, now)
			await adapter.createEnrollmentRequest(enrollment, now)

			const result = await adapter.approveEnrollment(
				'incorrect-code-hash',
				enrollment.id,
				'app-1',
				now,
			)

			expect(result).toBeNull()
		})

		it('should return null when the enrollment request has expired', async () => {
			const now = Date.now()
			const enrollment = createEnrollment({
				expiresAt: now - 1000,
			})

			await db.models.Application.create(createApplication())
			await adapter.enableEnrollment(now + 120_000, now)

			// Insert directly because the TTL index may eventually remove expired records.
			await db.models.Enrollment.create({
				...enrollment,
				expiresAt: new Date(enrollment.expiresAt),
			})

			// Claim the window for this request.
			await db.models.EnrollmentState.updateOne(
				{ id: 'global' },
				{ $set: { requestId: enrollment.id } },
			)

			const result = await adapter.approveEnrollment(
				enrollment.codeHash,
				enrollment.id,
				'app-1',
				now,
			)

			expect(result).toBeNull()
		})

		it('should return null when the enrollment request is not pending', async () => {
			const now = Date.now()
			const enrollment = createEnrollment({
				status: 'rejected',
			})

			await db.models.Application.create(createApplication())
			await adapter.enableEnrollment(now + 120_000, now)

			await db.models.Enrollment.create({
				...enrollment,
				expiresAt: new Date(enrollment.expiresAt),
			})

			await db.models.EnrollmentState.updateOne(
				{ id: 'global' },
				{ $set: { requestId: enrollment.id } },
			)

			const result = await adapter.approveEnrollment(
				enrollment.codeHash,
				enrollment.id,
				'app-1',
				now,
			)

			expect(result).toBeNull()
		})

		it('should return null when the enrollment window has expired', async () => {
			const now = Date.now()
			const enrollment = createEnrollment()

			await db.models.Application.create(createApplication())
			await adapter.enableEnrollment(now - 1000, now - 2000)

			await db.models.Enrollment.create({
				...enrollment,
				expiresAt: new Date(enrollment.expiresAt),
			})

			await db.models.EnrollmentState.updateOne(
				{ id: 'global' },
				{ $set: { requestId: enrollment.id } },
			)

			const result = await adapter.approveEnrollment(
				enrollment.codeHash,
				enrollment.id,
				'app-1',
				now,
			)

			expect(result).toBeNull()
		})
	})

	describe('getEnrollmentRequests', () => {
		it('should return pending enrollment requests', async () => {
			const now = Date.now()

			const enrollment = createEnrollment({
				createdAt: now,
				expiresAt: now + 60_000,
			})

			await db.models.Enrollment.create({
				...enrollment,
				expiresAt: new Date(enrollment.expiresAt),
			})

			const result = await adapter.getEnrollmentRequests()

			expect(result).toHaveLength(1)
			expect(result[0]).toMatchObject({
				id: enrollment.id,
				deviceId: enrollment.deviceId,
				publicKey: enrollment.publicKey,
				status: 'pending',
			})
		})

		it('should not include codeHash in results', async () => {
			const enrollment = createEnrollment()

			await db.models.Enrollment.create({
				...enrollment,
				expiresAt: new Date(enrollment.expiresAt),
			})

			const result = await adapter.getEnrollmentRequests()

			expect(result[0]).not.toHaveProperty('codeHash')
		})

		it('should not include MongoDB _id or __v in results', async () => {
			await db.models.Enrollment.create({
				...createEnrollment(),
			})

			const result = await adapter.getEnrollmentRequests()

			expect(result[0]).not.toHaveProperty('_id')
			expect(result[0]).not.toHaveProperty('__v')
		})

		it('should convert dates to timestamps', async () => {
			const now = Date.now()
			const enrollment = createEnrollment({
				createdAt: now,
				expiresAt: now + 60_000,
			})

			await db.models.Enrollment.create({
				...enrollment,
				expiresAt: new Date(enrollment.expiresAt),
			})

			const result = await adapter.getEnrollmentRequests()

			expect(result[0].createdAt).toBe(now)
			expect(result[0].expiresAt).toBe(enrollment.expiresAt)
		})

		it('should not return approved enrollment requests', async () => {
			await db.models.Enrollment.create({
				...createEnrollment({ status: 'approved' }),
			})

			const result = await adapter.getEnrollmentRequests()

			expect(result).toEqual([])
		})

		it('should not return rejected enrollment requests', async () => {
			await db.models.Enrollment.create({
				...createEnrollment({ status: 'rejected' }),
			})

			const result = await adapter.getEnrollmentRequests()

			expect(result).toEqual([])
		})

		it('should not return expired enrollment requests', async () => {
			await db.models.Enrollment.create({
				...createEnrollment({
					expiresAt: Date.now() - 1000,
				}),
			})

			const result = await adapter.getEnrollmentRequests()

			expect(result).toEqual([])
		})

		it('should return an empty array when no pending requests exist', async () => {
			const result = await adapter.getEnrollmentRequests()

			expect(result).toEqual([])
		})
	})
})
