import { expect } from 'vitest'
import type { Response } from 'supertest'

export function expectErrorResponse(
	response: Response,
	status: number,
	code: string,
	message: string,
): void {
	expect(response.status).toBe(status)

	expect(response.body).toEqual({
		success: false,
		error: {
			code,
			message,
		},
	})
}
