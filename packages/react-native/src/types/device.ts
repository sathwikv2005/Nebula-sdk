export interface DeviceCredentials {
	server: string
	deviceId: string
	applicationId: string
	keyAlias: string
	enrolledAt: number
}

export interface DeviceInfo {
	name?: string
	platform?: string
	os?: string
	osVersion?: string
	appVersion?: string
	[key: string]: unknown
}
