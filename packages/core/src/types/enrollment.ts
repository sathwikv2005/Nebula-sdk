import type { DeviceInfo } from './device.js'

export type EnrollmentStatus = 'pending' | 'approved' | 'rejected' | 'expired'

export interface EnrollmentRequest {
	id: string
	deviceId: string
	codeHash: string
	publicKey: string
	info: DeviceInfo
	status: EnrollmentStatus
	createdAt: number
	expiresAt: number
}

export type EnrollmentRequestResponse = Omit<EnrollmentRequest, 'codeHash'>

export type EnrollmentWindow = { expiresAt: number }
