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

	manufacturer?: string
	brand?: string
	model?: string
	device?: string
	hardware?: string
	board?: string
	product?: string

	architecture?: string
	supportedAbis?: string[]
	totalMemory?: number
	cpuCount?: number

	apiLevel?: number
	securityPatch?: string
	buildId?: string
	buildType?: string

	bundleId?: string
	buildNumber?: string
	appName?: string

	isEmulator?: boolean
	isTablet?: boolean
	isHardwareBacked?: boolean

	[key: string]: unknown
}
