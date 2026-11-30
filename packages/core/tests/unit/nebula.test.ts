import { beforeEach, describe, expect, it, vi } from 'vitest'

import { Nebula } from '../../src/nebula.js'
import { ConfigurationError } from '../../src/errors/index.js'
import type { NebulaOptions } from '../../src/types/config.js'

const validOptions = (): NebulaOptions => ({
	secret: 'a'.repeat(32),
	storage: {} as NebulaOptions['storage'],
})

describe('Nebula', () => {
	describe('constructor', () => {
		it('should reject missing options', () => {
			expect(() => new Nebula(null as unknown as NebulaOptions)).toThrow(ConfigurationError)
		})

		it('should reject non-object options', () => {
			expect(() => new Nebula('invalid' as unknown as NebulaOptions)).toThrow(ConfigurationError)
		})

		it('should reject missing storage', () => {
			expect(
				() =>
					new Nebula({
						...validOptions(),
						storage: undefined as unknown as NebulaOptions['storage'],
					}),
			).toThrow(ConfigurationError)
		})

		it('should reject array storage', () => {
			expect(
				() =>
					new Nebula({
						...validOptions(),
						storage: [] as unknown as NebulaOptions['storage'],
					}),
			).toThrow(ConfigurationError)
		})

		it('should reject missing secret', () => {
			expect(
				() =>
					new Nebula({
						...validOptions(),
						secret: undefined as unknown as string,
					}),
			).toThrow(ConfigurationError)
		})

		it('should reject secrets shorter than 32 characters', () => {
			expect(
				() =>
					new Nebula({
						...validOptions(),
						secret: 'a'.repeat(31),
					}),
			).toThrow(ConfigurationError)
		})

		it('should accept a secret of exactly 32 characters', () => {
			expect(
				() =>
					new Nebula({
						...validOptions(),
						secret: 'a'.repeat(32),
					}),
			).not.toThrow()
		})

		it.each([5, 13, 6.5, NaN, Infinity])('should reject enrollment code length %s', (length) => {
			expect(
				() =>
					new Nebula({
						...validOptions(),
						enrollmentCodeLength: length,
					}),
			).toThrow(ConfigurationError)
		})

		it.each([
			['enrollmentCodeTtlMs', 0],
			['enrollmentCodeTtlMs', -1],
			['enrollmentCodeTtlMs', 1.5],
			['challengeTtlMs', 0],
			['challengeTtlMs', -1],
			['sessionTtlMs', 0],
			['sessionTtlMs', Number.MAX_SAFE_INTEGER + 1],
		] as const)('should reject invalid %s value: %s', (key, value) => {
			expect(
				() =>
					new Nebula({
						...validOptions(),
						[key]: value,
					}),
			).toThrow(ConfigurationError)
		})

		it('should accept valid configuration', () => {
			expect(() => new Nebula(validOptions())).not.toThrow()
		})

		it('should expose all services', () => {
			const nebula = new Nebula(validOptions())

			expect(nebula.enrollment).toBeDefined()
			expect(nebula.application).toBeDefined()
			expect(nebula.session).toBeDefined()
			expect(nebula.authentication).toBeDefined()
			expect(nebula.device).toBeDefined()
		})
	})

	describe('initialize', () => {
		it('should initialize the storage adapter', async () => {
			const initialize = vi.fn().mockResolvedValue(undefined)

			const nebula = new Nebula({
				...validOptions(),
				storage: { initialize } as unknown as NebulaOptions['storage'],
			})

			await nebula.initialize()

			expect(initialize).toHaveBeenCalledOnce()
		})

		it('should work when storage does not implement initialize', async () => {
			const nebula = new Nebula(validOptions())

			await expect(nebula.initialize()).resolves.toBeUndefined()
		})

		it('should propagate storage initialization errors', async () => {
			const error = new Error('Database connection failed')

			const initialize = vi.fn().mockRejectedValue(error)

			const nebula = new Nebula({
				...validOptions(),
				storage: { initialize } as unknown as NebulaOptions['storage'],
			})

			await expect(nebula.initialize()).rejects.toThrow(error)
		})
	})
})
