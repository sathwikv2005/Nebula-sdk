import { describe, expect, it } from 'vitest'

import { getParam } from '../../src/utils/getParam.js'
import { NebulaExpressError } from '../../src/errors/expressError.js'
import { NebulaExpressErrorCode } from '../../src/errors/errorCode.js'

describe('getParam', () => {
	it('should return a valid string parameter', () => {
		expect(getParam('device-123')).toBe('device-123')
	})

	it('should return an empty string without modification', () => {
		expect(getParam('')).toBe('')
	})

	it('should preserve surrounding whitespace', () => {
		expect(getParam('  device-123  ')).toBe('  device-123  ')
	})

	it('should preserve special characters', () => {
		expect(getParam('device_123-test.456')).toBe('device_123-test.456')
	})

	it('should preserve Unicode characters', () => {
		expect(getParam('『ONE PIECE』は最高傑作だ。')).toBe('『ONE PIECE』は最高傑作だ。')
	})

	it.each([
		['undefined', undefined],
		['empty array', []],
		['single-element array', ['device-123']],
		['multiple-element array', ['device-123', 'device-456']],
	] as const)('should reject a %s parameter', (_description, value) => {
		expect(() => getParam(value as string[] | undefined)).toThrow(NebulaExpressError)
	})

	it('should throw an error with the correct message', () => {
		expect(() => getParam(undefined)).toThrow('Invalid route parameter')
	})

	it('should throw an error with the correct error code', () => {
		expect(() => getParam(undefined)).toThrow(
			expect.objectContaining({
				code: NebulaExpressErrorCode.INVALID_REQUEST,
				message: 'Invalid route parameter',
			}),
		)
	})
})
