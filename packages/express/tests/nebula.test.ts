import { describe, expect, it, vi } from 'vitest'
import type { RequestHandler } from 'express'

import { Nebula } from '../src/nebula.js'
import type { NebulaOptions } from '../src/types/config.js'

import { setupExpressTestDatabase } from './fixtures/database.js'
import { createTestNebulaOptions } from './fixtures/config.js'
import { createTestNebula } from './fixtures/nebula.js'

describe('Nebula', () => {
	const database = setupExpressTestDatabase()

	describe('constructor', () => {
		it('should throw when neither a connection nor URI is provided', () => {
			expect(
				() =>
					new Nebula({
						...createTestNebulaOptions(),
					} as NebulaOptions),
			).toThrow('Either a MongoDB connection or URI must be provided.')
		})

		it('should throw when both admin and adminAuth are provided', () => {
			const adminAuth: RequestHandler = (_req, _res, next) => next()

			expect(
				() =>
					new Nebula({
						...createTestNebulaOptions(),
						connection: database.connection,
						adminAuth,
						loginPath: '/login',
					} as unknown as NebulaOptions),
			).toThrow('Provide either admin credentials or adminAuth middleware, but not both.')
		})

		it('should throw when adminAuth is provided without loginPath', () => {
			const adminAuth: RequestHandler = (_req, _res, next) => next()

			const { admin: _admin, ...options } = createTestNebulaOptions()

			expect(
				() =>
					new Nebula({
						...options,
						connection: database.connection,
						adminAuth,
					} as NebulaOptions),
			).toThrow('loginPath must be provided when using custom adminAuth middleware.')
		})

		it('should throw when loginPath is provided without adminAuth', () => {
			expect(
				() =>
					new Nebula({
						...createTestNebulaOptions(),
						connection: database.connection,
						loginPath: '/login',
					} as unknown as NebulaOptions),
			).toThrow('loginPath can only be provided when using custom adminAuth middleware.')
		})

		it('should construct successfully with an existing connection and built-in admin auth', () => {
			const nebula = createTestNebula(database.connection, createTestNebulaOptions())

			expect(nebula).toBeInstanceOf(Nebula)
			expect(typeof nebula.router()).toBe('function')
		})

		it('should construct successfully with custom admin auth', () => {
			const adminAuth: RequestHandler = (_req, _res, next) => next()

			const { admin: _admin, ...options } = createTestNebulaOptions()

			const nebula = new Nebula({
				...options,
				connection: database.connection,
				adminAuth,
				loginPath: '/login',
			})

			expect(nebula).toBeInstanceOf(Nebula)
		})
	})

	describe('lifecycle', () => {
		it('should not close an externally managed connection', async () => {
			const closeSpy = vi.spyOn(database.connection, 'close')

			const nebula = createTestNebula(database.connection, createTestNebulaOptions())

			await nebula.close()

			expect(closeSpy).not.toHaveBeenCalled()

			closeSpy.mockRestore()
		})

		it('should initialize core and create the initial admin account', async () => {
			const nebula = createTestNebula(database.connection, createTestNebulaOptions())

			await nebula.initialize()

			const adminCount = await database.connection.collection('nebula_admins').countDocuments()

			expect(adminCount).toBe(1)
		})

		it('should not create another initial admin when initialized again', async () => {
			const nebula = createTestNebula(database.connection, createTestNebulaOptions())

			await nebula.initialize()
			await nebula.initialize()

			const adminCount = await database.connection.collection('nebula_admins').countDocuments()

			expect(adminCount).toBe(1)
		})
	})

	describe('public methods', () => {
		it('should return the Nebula router', () => {
			const nebula = createTestNebula(database.connection, createTestNebulaOptions())

			expect(typeof nebula.router()).toBe('function')
		})

		it('should return device authentication middleware', () => {
			const nebula = createTestNebula(database.connection, createTestNebulaOptions())

			expect(typeof nebula.authDevice()).toBe('function')
		})
	})
})
