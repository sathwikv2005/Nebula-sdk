import { describe, expect, it } from 'vitest'

import { parseDeviceInfo } from '../../src/utils/parseDeviceInfo.js'

const defaultInfo = {
	name: 'Unknown',
	platform: 'Unknown',
	os: 'Unknown',
	osVersion: 'Unknown',
	appVersion: 'Not specified',
}

const deviceInfo = {
	name: 'Test Device',
	platform: 'desktop',
	os: 'Windows',
	osVersion: '11',
	appVersion: '1.0.0',
}

describe('parseDeviceInfo', () => {
	it('should parse valid device information', () => {
		expect(parseDeviceInfo(deviceInfo)).toEqual(deviceInfo)
	})

	it('should return default values for an empty object', () => {
		expect(parseDeviceInfo({})).toEqual(defaultInfo)
	})

	it.each([
		['undefined', undefined],
		['null', null],
		['string', 'invalid'],
		['number', 123],
		['boolean', true],
		['array', []],
	])('should return default values for %s input', (_description, input) => {
		expect(parseDeviceInfo(input)).toEqual(defaultInfo)
	})

	it('should populate missing fields with default values', () => {
		expect(
			parseDeviceInfo({
				name: 'Test Device',
				os: 'Linux',
			}),
		).toEqual({
			...defaultInfo,
			name: 'Test Device',
			os: 'Linux',
		})
	})

	it('should trim surrounding whitespace from all standard fields', () => {
		expect(
			parseDeviceInfo({
				name: '  Test Device  ',
				platform: '  desktop  ',
				os: '  Windows  ',
				osVersion: '  11  ',
				appVersion: '  1.0.0  ',
			}),
		).toEqual(deviceInfo)
	})

	it('should preserve whitespace within strings', () => {
		expect(
			parseDeviceInfo({
				name: 'My Test Device',
			}).name,
		).toBe('My Test Device')
	})

	it.each([
		['empty', ''],
		['whitespace-only', '   '],
		['numeric', 123],
		['boolean', true],
		['null', null],
		['undefined', undefined],
		['object', {}],
		['array', []],
	])('should replace %s standard field values with defaults', (_description, value) => {
		expect(
			parseDeviceInfo({
				name: value,
				platform: value,
				os: value,
				osVersion: value,
				appVersion: value,
			}),
		).toEqual(defaultInfo)
	})

	it.each(Object.keys(deviceInfo))('should truncate the %s field to 128 characters', (field) => {
		const value = 'a'.repeat(256)

		expect(
			parseDeviceInfo({
				[field]: value,
			}),
		).toEqual({
			...defaultInfo,
			[field]: 'a'.repeat(128),
		})
	})

	it('should preserve strings containing exactly 128 characters', () => {
		const name = 'a'.repeat(128)

		expect(parseDeviceInfo({ name }).name).toBe(name)
	})

	it('should trim strings before truncating them', () => {
		const name = `   ${'a'.repeat(256)}   `

		expect(parseDeviceInfo({ name }).name).toBe('a'.repeat(128))
	})

	it('should preserve additional device information', () => {
		const info = {
			...deviceInfo,
			manufacturer: 'Samsung',
			isHardwareBacked: true,
			apiLevel: 36,
		}

		expect(parseDeviceInfo(info)).toEqual(info)
	})

	it('should preserve additional properties of different types', () => {
		const info = {
			...deviceInfo,
			customString: 'custom-value',
			customEmptyString: '',
			customNumber: 123,
			customZero: 0,
			customBoolean: true,
			customFalse: false,
			customNull: null,
			customArray: ['arm64-v8a', 'x86_64'],
			customObject: {
				manufacturer: 'Samsung',
				model: 'Test Model',
				build: {
					type: 'release',
					debuggable: false,
				},
			},
		}

		expect(parseDeviceInfo(info)).toStrictEqual(info)
	})

	it('should populate missing standard fields while preserving additional properties', () => {
		expect(
			parseDeviceInfo({
				name: 'Test Device',
				isHardwareBacked: true,
				manufacturer: 'Samsung',
			}),
		).toEqual({
			...defaultInfo,
			name: 'Test Device',
			isHardwareBacked: true,
			manufacturer: 'Samsung',
		})
	})

	it('should populate all standard fields when only additional properties are provided', () => {
		expect(
			parseDeviceInfo({
				isHardwareBacked: false,
				manufacturer: 'Samsung',
				apiLevel: 36,
			}),
		).toEqual({
			...defaultInfo,
			isHardwareBacked: false,
			manufacturer: 'Samsung',
			apiLevel: 36,
		})
	})

	it('should validate standard fields without modifying additional properties', () => {
		expect(
			parseDeviceInfo({
				name: 123,
				platform: null,
				os: '  Android  ',
				osVersion: false,
				appVersion: '',
				isHardwareBacked: true,
				customField: '  custom value  ',
			}),
		).toEqual({
			...defaultInfo,
			os: 'Android',
			isHardwareBacked: true,
			customField: '  custom value  ',
		})
	})

	it('should not truncate additional string properties', () => {
		const value = 'a'.repeat(256)

		expect(
			parseDeviceInfo({
				name: value,
				customField: value,
			}),
		).toEqual({
			...defaultInfo,
			name: 'a'.repeat(128),
			customField: value,
		})
	})

	it('should preserve undefined additional properties', () => {
		expect(
			parseDeviceInfo({
				...deviceInfo,
				customField: undefined,
			}),
		).toStrictEqual({
			...deviceInfo,
			customField: undefined,
		})
	})

	it('should preserve valid Unicode strings', () => {
		const name = 'テストデバイス'

		expect(parseDeviceInfo({ name }).name).toBe(name)
	})

	it('should not modify the original input object', () => {
		const input = Object.freeze({
			name: '  Test Device  ',
			os: '  Linux  ',
			isHardwareBacked: true,
			customField: '  custom value  ',
		})

		parseDeviceInfo(input)

		expect(input).toEqual({
			name: '  Test Device  ',
			os: '  Linux  ',
			isHardwareBacked: true,
			customField: '  custom value  ',
		})
	})

	it('should return a new object', () => {
		expect(parseDeviceInfo(deviceInfo)).not.toBe(deviceInfo)
	})
})
