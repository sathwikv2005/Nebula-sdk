import { deleteKey, generateKey, getKeyAlias, isHardwareBacked, keyExists } from '../crypto/keys'
import { randomInt } from '../crypto/random'
import { NebulaError } from '../errors'
import type { DeviceInfo } from '../types/device'
import { getDevice, getDeviceInfo, setDevice, removeDevice } from '../util/device'
import { request } from '../util/request'
import { getOrigin } from '../util/url'
import type { SessionStorage } from '../storage/session'

async function generateEnrollmentCode(length: number): Promise<string> {
	if (!Number.isInteger(length) || length < 6 || length > 12) {
		throw new RangeError('Invalid enrollment code length')
	}

	return (await randomInt(10 ** (length - 1), 10 ** length)).toString()
}
async function cleanupEnrollmentKey(alias: string): Promise<void> {
	try {
		const deleted = await deleteKey(alias)

		if (!deleted && (await keyExists(alias))) {
			throw new Error('Failed to delete device identity key.')
		}
	} catch (error) {
		console.warn('Nebula: Enrollment key cleanup failed.', error)
	}
}

export async function requestEnrollment(
	url: string,
	basePath: string,
	codeLength: number,
	requireHardwareBackedKeys: boolean,
	identity?: string,
): Promise<string> {
	const alias = getKeyAlias(identity ?? url)
	const domain = getOrigin(url)

	if (await getDevice(alias)) {
		throw new NebulaError('Device credentials already exist for this identity.')
	}

	if (await keyExists(alias)) {
		throw new NebulaError('A device identity key already exists for this identity.')
	}

	const enrollmentCode = await generateEnrollmentCode(codeLength)
	const publicKey = await generateKey(alias)

	try {
		const hardwareBacked = await isHardwareBacked(alias)

		if (requireHardwareBackedKeys && !hardwareBacked) {
			throw new NebulaError('Generating hardware-backed keys failed.')
		}

		const info: DeviceInfo = {
			...(await getDeviceInfo()),
			isHardwareBacked: hardwareBacked,
		}

		const { data } = await request<{ deviceId: string }>(
			`${domain}${basePath}/enrollment/request`,
			{
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
				},
				body: JSON.stringify({
					code: enrollmentCode,
					publicKey,
					info,
				}),
			},
		)

		const deviceId = data?.deviceId

		if (typeof deviceId !== 'string' || !deviceId.trim()) {
			throw new NebulaError('Enrollment failed. The server did not return a valid device ID.')
		}

		await setDevice(alias, {
			keyAlias: alias,
			server: domain,
			deviceId,
			enrolledAt: Date.now(),
		})

		return enrollmentCode
	} catch (error) {
		await cleanupEnrollmentKey(alias)
		throw error
	}
}

export async function isEnrolled(identity: string): Promise<boolean> {
	const alias = getKeyAlias(identity)

	const device = await getDevice(alias)

	if (device === null) {
		return false
	}

	return keyExists(alias)
}

export async function forget(sessions: SessionStorage, identity: string): Promise<void> {
	const alias = getKeyAlias(identity)

	sessions.removeIdentity(alias)

	if (await keyExists(alias)) {
		const deleted = await deleteKey(alias)

		if (!deleted && (await keyExists(alias))) {
			throw new NebulaError('Failed to delete device identity key.')
		}
	}

	await removeDevice(alias)
}
