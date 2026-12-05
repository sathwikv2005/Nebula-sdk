import type { Session } from './session'

export interface ApiResponse<T> {
	success: boolean
	data?: T
	message?: string
	challenge?: string
	session?: Session
	error?: {
		code: string
		message: string
	}
}
