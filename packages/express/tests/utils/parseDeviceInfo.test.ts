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

	it('should trim surrounding whitespace from all fields', () => {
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
	])('should replace %s field values with defaults', (_description, value) => {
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

	it('should ignore unknown properties', () => {
		expect(
			parseDeviceInfo({
				...deviceInfo,
				unknown: 'unknown-value',
				password: 'test-password',
				isAdmin: true,
			}),
		).toEqual(deviceInfo)
	})

	it('should preserve valid Unicode strings', () => {
		const name = 'テストデバイス'

		expect(parseDeviceInfo({ name }).name).toBe(name)
	})

	it('should not modify the original input object', () => {
		const input = Object.freeze({
			name: '  Test Device  ',
			os: '  Linux  ',
		})

		parseDeviceInfo(input)

		expect(input).toEqual({
			name: '  Test Device  ',
			os: '  Linux  ',
		})
	})
})
