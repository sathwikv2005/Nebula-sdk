import { beforeAll, describe, expect, it } from 'vitest'

import {
	generateSessionToken,
	hashPassword,
	hashToken,
	verifyPassword,
} from '../../src/utils/hash.js'

const PASSWORD = 'test-password'

describe('hash utilities', () => {
	let passwordHash: string

	beforeAll(async () => {
		passwordHash = await hashPassword(PASSWORD)
	})

	describe('hashPassword', () => {
		it('should return a string', () => {
			expect(typeof passwordHash).toBe('string')
		})

		it('should return a hash in salt:key format', () => {
			expect(passwordHash).toMatch(/^[a-f0-9]{32}:[a-f0-9]{128}$/)
		})

		it('should generate a 16-byte salt', () => {
			const [salt] = passwordHash.split(':')

			expect(Buffer.from(salt, 'hex')).toHaveLength(16)
		})

		it('should generate a 64-byte derived key', () => {
			const [, key] = passwordHash.split(':')

			expect(Buffer.from(key, 'hex')).toHaveLength(64)
		})

		it('should not store the original password in plaintext', () => {
			expect(passwordHash).not.toContain(PASSWORD)
		})

		it('should generate different hashes for the same password', async () => {
			const secondHash = await hashPassword(PASSWORD)

			expect(secondHash).not.toBe(passwordHash)
		})

		it('should generate a different salt for each password hash', async () => {
			const secondHash = await hashPassword(PASSWORD)

			const [firstSalt] = passwordHash.split(':')
			const [secondSalt] = secondHash.split(':')

			expect(firstSalt).not.toBe(secondSalt)
		})

		it('should support Unicode passwords', async () => {
			const password = 'パスワード🔐'
			const hash = await hashPassword(password)

			expect(await verifyPassword(password, hash)).toBe(true)
		})

		it('should support long passwords', async () => {
			const password = 'a'.repeat(1024)
			const hash = await hashPassword(password)

			expect(await verifyPassword(password, hash)).toBe(true)
		})
	})

	describe('verifyPassword', () => {
		it('should verify the correct password', async () => {
			expect(await verifyPassword(PASSWORD, passwordHash)).toBe(true)
		})

		it('should reject an incorrect password', async () => {
			expect(await verifyPassword('wrong-password', passwordHash)).toBe(false)
		})

		it('should reject passwords with different casing', async () => {
			expect(await verifyPassword(PASSWORD.toUpperCase(), passwordHash)).toBe(false)
		})

		it('should reject passwords with additional whitespace', async () => {
			expect(await verifyPassword(` ${PASSWORD} `, passwordHash)).toBe(false)
		})

		it('should reject an empty password for a nonempty password hash', async () => {
			expect(await verifyPassword('', passwordHash)).toBe(false)
		})

		it('should verify independently salted hashes of the same password', async () => {
			const secondHash = await hashPassword(PASSWORD)

			expect(secondHash).not.toBe(passwordHash)
			expect(await verifyPassword(PASSWORD, passwordHash)).toBe(true)
			expect(await verifyPassword(PASSWORD, secondHash)).toBe(true)
		})

		it.each([
			['empty hash', ''],
			['missing separator', 'invalid-hash'],
			['missing salt', `:${'a'.repeat(128)}`],
			['missing key', `${'a'.repeat(32)}:`],
			['invalid salt length', `abcd:${'a'.repeat(128)}`],
			['invalid key length', `${'a'.repeat(32)}:abcd`],
			['invalid hexadecimal salt', `${'z'.repeat(32)}:${'a'.repeat(128)}`],
			['invalid hexadecimal key', `${'a'.repeat(32)}:${'z'.repeat(128)}`],
		])('should reject a malformed hash with %s', async (_description, hash) => {
			expect(await verifyPassword(PASSWORD, hash)).toBe(false)
		})

		it('should reject a modified derived key', async () => {
			const [salt, key] = passwordHash.split(':')
			const modifiedKey = `${key[0] === '0' ? '1' : '0'}${key.slice(1)}`

			expect(await verifyPassword(PASSWORD, `${salt}:${modifiedKey}`)).toBe(false)
		})

		it('should reject a modified salt', async () => {
			const [salt, key] = passwordHash.split(':')
			const modifiedSalt = `${salt[0] === '0' ? '1' : '0'}${salt.slice(1)}`

			expect(await verifyPassword(PASSWORD, `${modifiedSalt}:${key}`)).toBe(false)
		})
	})

	describe('hashToken', () => {
		it('should return a 64-character hexadecimal hash', () => {
			expect(hashToken('test-token')).toMatch(/^[a-f0-9]{64}$/)
		})

		it('should produce the correct SHA-256 hash', () => {
			expect(hashToken('abc')).toBe(
				'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
			)
		})

		it('should produce deterministic hashes', () => {
			expect(hashToken('test-token')).toBe(hashToken('test-token'))
		})

		it('should produce different hashes for different tokens', () => {
			expect(hashToken('first-token')).not.toBe(hashToken('second-token'))
		})

		it('should be case-sensitive', () => {
			expect(hashToken('test-token')).not.toBe(hashToken('TEST-TOKEN'))
		})

		it('should preserve whitespace when hashing tokens', () => {
			expect(hashToken('test-token')).not.toBe(hashToken(' test-token '))
		})

		it('should support empty strings', () => {
			expect(hashToken('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
		})
	})

	describe('generateSessionToken', () => {
		it('should return a string', () => {
			expect(typeof generateSessionToken()).toBe('string')
		})

		it('should generate a 43-character token', () => {
			expect(generateSessionToken()).toHaveLength(43)
		})

		it('should generate a URL-safe token without padding', () => {
			expect(generateSessionToken()).toMatch(/^[A-Za-z0-9_-]{43}$/)
		})

		it('should encode exactly 32 bytes', () => {
			const token = generateSessionToken()

			expect(Buffer.from(token, 'base64url')).toHaveLength(32)
		})

		it('should generate different tokens on consecutive calls', () => {
			expect(generateSessionToken()).not.toBe(generateSessionToken())
		})

		it('should generate distinct tokens across multiple calls', () => {
			const tokens = Array.from({ length: 1000 }, () => generateSessionToken())

			expect(new Set(tokens).size).toBe(tokens.length)
		})

		it('should generate tokens compatible with hashToken', () => {
			const token = generateSessionToken()
			const hash = hashToken(token)

			expect(hash).toMatch(/^[a-f0-9]{64}$/)
			expect(hashToken(token)).toBe(hash)
		})

		it('should reject hashes containing additional segments', async () => {
			expect(await verifyPassword(PASSWORD, `${passwordHash}:invalid`)).toBe(false)
		})

		it('should reject hashes containing trailing invalid hexadecimal characters', async () => {
			expect(await verifyPassword(PASSWORD, `${passwordHash}zz`)).toBe(false)
		})

		it('should reject hashes containing an odd number of hexadecimal characters', async () => {
			expect(await verifyPassword(PASSWORD, `${passwordHash}a`)).toBe(false)
		})
	})
})
