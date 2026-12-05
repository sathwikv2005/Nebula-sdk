export interface ApiResponse<T> {
	success: boolean
	data?: T
	message?: string
	challenge?: string
	token?: string
	error?: {
		code: string
		message: string
	}
}
