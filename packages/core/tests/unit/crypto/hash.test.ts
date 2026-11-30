import { describe, expect, it } from 'vitest'

import {
	hash,
	verifyHash,
	generateEnrollmentCode,
	generateChallenge,
	generateSessionToken,
	hashSessionToken,
} from '../../../src/crypto/hash.js'

describe('Crypto Hash Utilities', () => {
	const secret = 'a'.repeat(32)

	// -------------------------------------------------------------------------
	// hash
	// -------------------------------------------------------------------------

	describe('hash', () => {
		it('should generate a hexadecimal HMAC-SHA256 hash', () => {
			const result = hash('hello', secret)

			expect(result).toMatch(/^[a-f0-9]{64}$/)
		})

		it('should generate the same hash for the same input and secret', () => {
			const first = hash('hello', secret)
			const second = hash('hello', secret)

			expect(first).toBe(second)
		})

		it('should generate different hashes for different values', () => {
			const first = hash('hello', secret)
			const second = hash('world', secret)

			expect(first).not.toBe(second)
		})

		it('should generate different hashes for different secrets', () => {
			const first = hash('hello', secret)
			const second = hash('hello', 'b'.repeat(32))

			expect(first).not.toBe(second)
		})

		it('should support empty strings', () => {
			expect(hash('', secret)).toMatch(/^[a-f0-9]{64}$/)
		})
	})

	// -------------------------------------------------------------------------
	// verifyHash
	// -------------------------------------------------------------------------

	describe('verifyHash', () => {
		it('should return true for a matching value and hash', () => {
			const hashed = hash('hello', secret)

			expect(verifyHash('hello', hashed, secret)).toBe(true)
		})

		it('should return false for a different value', () => {
			const hashed = hash('hello', secret)

			expect(verifyHash('world', hashed, secret)).toBe(false)
		})

		it('should return false for an incorrect secret', () => {
			const hashed = hash('hello', secret)

			expect(verifyHash('hello', hashed, 'b'.repeat(32))).toBe(false)
		})

		it('should return false for an invalid hash length', () => {
			expect(verifyHash('hello', 'abc', secret)).toBe(false)
		})

		it('should return false for an empty hash', () => {
			expect(verifyHash('hello', '', secret)).toBe(false)
		})

		it('should return false for a hash containing invalid hexadecimal characters', () => {
			expect(verifyHash('hello', 'z'.repeat(64), secret)).toBe(false)
		})
	})

	// -------------------------------------------------------------------------
	// generateEnrollmentCode
	// -------------------------------------------------------------------------

	describe('generateEnrollmentCode', () => {
		it('should generate a six-digit enrollment code by default', () => {
			const code = generateEnrollmentCode(6)

			expect(code).toMatch(/^\d{6}$/)
		})

		it('should generate a code with the requested length', () => {
			for (const length of [6, 7, 8, 9, 10, 11, 12]) {
				const code = generateEnrollmentCode(length)

				expect(code).toMatch(new RegExp(`^\\d{${length}}$`))
			}
		})

		it('should generate codes within the valid range', () => {
			for (let i = 0; i < 100; i++) {
				const code = Number(generateEnrollmentCode(6))

				expect(code).toBeGreaterThanOrEqual(100_000)
				expect(code).toBeLessThanOrEqual(999_999)
			}
		})

		it('should generate different codes across multiple calls', () => {
			const codes = new Set(Array.from({ length: 20 }, () => generateEnrollmentCode(6)))

			expect(codes.size).toBeGreaterThan(1)
		})

		it.each([0, 1, 5, 13, 20, -1])('should reject invalid code length: %i', (length) => {
			expect(() => generateEnrollmentCode(length)).toThrow(RangeError)
		})

		it.each([6.5, 8.2, NaN, Infinity])('should reject non-integer code length: %s', (length) => {
			expect(() => generateEnrollmentCode(length)).toThrow(RangeError)
		})

		it('should accept the minimum supported length', () => {
			expect(generateEnrollmentCode(6)).toMatch(/^\d{6}$/)
		})

		it('should accept the maximum supported length', () => {
			expect(generateEnrollmentCode(12)).toMatch(/^\d{12}$/)
		})
	})

	// -------------------------------------------------------------------------
	// generateChallenge
	// -------------------------------------------------------------------------

	describe('generateChallenge', () => {
		it('should generate a Base64URL-encoded challenge', () => {
			const challenge = generateChallenge()

			expect(challenge).toMatch(/^[A-Za-z0-9_-]+$/)
		})

		it('should generate a challenge with 32 bytes of entropy', () => {
			const challenge = generateChallenge()

			expect(Buffer.from(challenge, 'base64url')).toHaveLength(32)
		})

		it('should generate a different challenge on each call', () => {
			const first = generateChallenge()
			const second = generateChallenge()

			expect(first).not.toBe(second)
		})
	})

	// -------------------------------------------------------------------------
	// generateSessionToken
	// -------------------------------------------------------------------------

	describe('generateSessionToken', () => {
		it('should generate a Base64URL-encoded session token', () => {
			const token = generateSessionToken()

			expect(token).toMatch(/^[A-Za-z0-9_-]+$/)
		})

		it('should generate a token with 32 bytes of entropy', () => {
			const token = generateSessionToken()

			expect(Buffer.from(token, 'base64url')).toHaveLength(32)
		})

		it('should generate a different token on each call', () => {
			const first = generateSessionToken()
			const second = generateSessionToken()

			expect(first).not.toBe(second)
		})
	})

	// -------------------------------------------------------------------------
	// hashSessionToken
	// -------------------------------------------------------------------------

	describe('hashSessionToken', () => {
		it('should generate a hexadecimal SHA-256 hash', () => {
			const result = hashSessionToken('test-session-token')

			expect(result).toMatch(/^[a-f0-9]{64}$/)
		})

		it('should generate deterministic hashes', () => {
			const first = hashSessionToken('test-session-token')
			const second = hashSessionToken('test-session-token')

			expect(first).toBe(second)
		})

		it('should generate different hashes for different tokens', () => {
			const first = hashSessionToken('token-1')
			const second = hashSessionToken('token-2')

			expect(first).not.toBe(second)
		})

		it('should not expose the original session token', () => {
			const token = generateSessionToken()
			const hashed = hashSessionToken(token)

			expect(hashed).not.toContain(token)
			expect(hashed).not.toBe(token)
		})
	})
})
