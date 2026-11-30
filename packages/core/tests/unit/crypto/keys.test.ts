import { generateKeyPairSync, sign } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import {
	validatePublicKey,
	getPublicKeyAlgorithm,
	normalizePublicKey,
	verifySignature,
} from '../../../src/crypto/keys.js'

// -----------------------------------------------------------------------------
// Test key generation
// -----------------------------------------------------------------------------

const ed25519 = generateKeyPairSync('ed25519')

const ecdsa = generateKeyPairSync('ec', {
	namedCurve: 'prime256v1',
})

const unsupported = generateKeyPairSync('ec', {
	namedCurve: 'secp384r1',
})

function exportPublicKey(key: typeof ed25519.publicKey): string {
	return key
		.export({
			format: 'der',
			type: 'spki',
		})
		.toString('base64')
}

const ed25519PublicKey = exportPublicKey(ed25519.publicKey)
const ecdsaPublicKey = exportPublicKey(ecdsa.publicKey)
const unsupportedPublicKey = exportPublicKey(unsupported.publicKey)

// Convert an Ed25519 DER/SPKI key into OpenSSH format.
function toOpenSSH(publicKey: string): string {
	const der = Buffer.from(publicKey, 'base64')
	const rawKey = der.subarray(-32)

	const algorithm = Buffer.from('ssh-ed25519')
	const algorithmLength = Buffer.alloc(4)
	algorithmLength.writeUInt32BE(algorithm.length)

	const keyLength = Buffer.alloc(4)
	keyLength.writeUInt32BE(rawKey.length)

	const blob = Buffer.concat([algorithmLength, algorithm, keyLength, rawKey])

	return `ssh-ed25519 ${blob.toString('base64')} test-key`
}

const ed25519OpenSSH = toOpenSSH(ed25519PublicKey)

// -----------------------------------------------------------------------------
// Signature generation
// -----------------------------------------------------------------------------

const message = 'Nebula authentication challenge'

const ed25519Signature = sign(null, Buffer.from(message), ed25519.privateKey).toString('base64')

const ecdsaSignature = sign('sha256', Buffer.from(message), ecdsa.privateKey).toString('base64')

// =============================================================================
// Tests
// =============================================================================

describe('Crypto Key Utilities', () => {
	// -------------------------------------------------------------------------
	// validatePublicKey
	// -------------------------------------------------------------------------

	describe('validatePublicKey', () => {
		it('should accept a valid Ed25519 DER/SPKI public key', () => {
			expect(validatePublicKey(ed25519PublicKey)).toBe(true)
		})

		it('should accept a valid Ed25519 OpenSSH public key', () => {
			expect(validatePublicKey(ed25519OpenSSH)).toBe(true)
		})

		it('should accept a valid ECDSA P-256 public key', () => {
			expect(validatePublicKey(ecdsaPublicKey)).toBe(true)
		})

		it('should reject an unsupported key algorithm', () => {
			expect(validatePublicKey(unsupportedPublicKey)).toBe(false)
		})

		it('should reject an invalid public key', () => {
			expect(validatePublicKey('invalid-key')).toBe(false)
		})

		it('should reject an empty public key', () => {
			expect(validatePublicKey('')).toBe(false)
		})

		it('should reject malformed Base64 DER data', () => {
			expect(validatePublicKey('aW52YWxpZA==')).toBe(false)
		})

		it('should reject an invalid OpenSSH key', () => {
			expect(validatePublicKey('ssh-ed25519 invalid-data')).toBe(false)
		})

		it('should reject an OpenSSH key with missing data', () => {
			expect(validatePublicKey('ssh-ed25519')).toBe(false)
		})
	})

	// -------------------------------------------------------------------------
	// getPublicKeyAlgorithm
	// -------------------------------------------------------------------------

	describe('getPublicKeyAlgorithm', () => {
		it('should identify Ed25519 DER/SPKI keys', () => {
			expect(getPublicKeyAlgorithm(ed25519PublicKey)).toBe('ed25519')
		})

		it('should identify Ed25519 OpenSSH keys', () => {
			expect(getPublicKeyAlgorithm(ed25519OpenSSH)).toBe('ed25519')
		})

		it('should identify ECDSA P-256 keys', () => {
			expect(getPublicKeyAlgorithm(ecdsaPublicKey)).toBe('ecdsa-p256')
		})

		it('should return null for unsupported algorithms', () => {
			expect(getPublicKeyAlgorithm(unsupportedPublicKey)).toBeNull()
		})

		it('should return null for invalid public keys', () => {
			expect(getPublicKeyAlgorithm('invalid-key')).toBeNull()
		})

		it('should return null for an empty public key', () => {
			expect(getPublicKeyAlgorithm('')).toBeNull()
		})
	})

	// -------------------------------------------------------------------------
	// normalizePublicKey
	// -------------------------------------------------------------------------

	describe('normalizePublicKey', () => {
		it('should normalize an Ed25519 DER/SPKI key', () => {
			const normalized = normalizePublicKey(ed25519PublicKey)

			expect(normalized).toBe(ed25519PublicKey)
			expect(validatePublicKey(normalized)).toBe(true)
		})

		it('should normalize an Ed25519 OpenSSH key into DER/SPKI Base64', () => {
			const normalized = normalizePublicKey(ed25519OpenSSH)

			expect(normalized).toBe(ed25519PublicKey)
			expect(validatePublicKey(normalized)).toBe(true)
		})

		it('should normalize an ECDSA P-256 key', () => {
			const normalized = normalizePublicKey(ecdsaPublicKey)

			expect(normalized).toBe(ecdsaPublicKey)
			expect(validatePublicKey(normalized)).toBe(true)
		})

		it('should produce the same normalized key for equivalent formats', () => {
			const fromDER = normalizePublicKey(ed25519PublicKey)
			const fromOpenSSH = normalizePublicKey(ed25519OpenSSH)

			expect(fromDER).toBe(fromOpenSSH)
		})

		it('should throw for an unsupported key algorithm', () => {
			expect(() => normalizePublicKey(unsupportedPublicKey)).toThrow(
				'Unsupported public key algorithm',
			)
		})

		it('should throw for an invalid public key', () => {
			expect(() => normalizePublicKey('invalid-key')).toThrow()
		})

		it('should throw for an empty public key', () => {
			expect(() => normalizePublicKey('')).toThrow()
		})
	})

	// -------------------------------------------------------------------------
	// verifySignature
	// -------------------------------------------------------------------------

	describe('verifySignature', () => {
		describe('Ed25519', () => {
			it('should verify a valid Ed25519 signature', () => {
				expect(verifySignature(ed25519PublicKey, message, ed25519Signature)).toBe(true)
			})

			it('should verify a signature using an OpenSSH public key', () => {
				expect(verifySignature(ed25519OpenSSH, message, ed25519Signature)).toBe(true)
			})

			it('should reject a signature for a different message', () => {
				expect(verifySignature(ed25519PublicKey, 'modified message', ed25519Signature)).toBe(false)
			})

			it('should reject a signature generated by another key', () => {
				const anotherKey = generateKeyPairSync('ed25519')

				const signature = sign(null, Buffer.from(message), anotherKey.privateKey).toString('base64')

				expect(verifySignature(ed25519PublicKey, message, signature)).toBe(false)
			})
		})

		describe('ECDSA P-256', () => {
			it('should verify a valid ECDSA P-256 signature', () => {
				expect(verifySignature(ecdsaPublicKey, message, ecdsaSignature)).toBe(true)
			})

			it('should reject a signature for a different message', () => {
				expect(verifySignature(ecdsaPublicKey, 'modified message', ecdsaSignature)).toBe(false)
			})

			it('should reject a signature generated by another key', () => {
				const anotherKey = generateKeyPairSync('ec', {
					namedCurve: 'prime256v1',
				})

				const signature = sign('sha256', Buffer.from(message), anotherKey.privateKey).toString(
					'base64',
				)

				expect(verifySignature(ecdsaPublicKey, message, signature)).toBe(false)
			})
		})

		describe('Invalid inputs', () => {
			it('should return false for an invalid public key', () => {
				expect(verifySignature('invalid-key', message, ed25519Signature)).toBe(false)
			})

			it('should return false for an unsupported key algorithm', () => {
				expect(verifySignature(unsupportedPublicKey, message, ed25519Signature)).toBe(false)
			})

			it('should return false for an empty signature', () => {
				expect(verifySignature(ed25519PublicKey, message, '')).toBe(false)
			})

			it('should return false for an invalid signature', () => {
				expect(verifySignature(ed25519PublicKey, message, 'invalid-signature')).toBe(false)
			})

			it('should return false for a corrupted signature', () => {
				const corrupted = Buffer.alloc(64, 0).toString('base64')

				expect(verifySignature(ed25519PublicKey, message, corrupted)).toBe(false)
			})
		})
	})
})
