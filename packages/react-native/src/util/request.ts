import { NebulaError, NetworkRequestError } from '../errors'
import type { ApiResponse } from '../types/apiResponse'

export async function request(endpoint: string, options?: RequestInit): Promise<ApiResponse<null>> {
	let res: Response

	try {
		res = await fetch(endpoint, options)
	} catch (error) {
		throw new NetworkRequestError(`Network request failed: ${endpoint}`, { cause: error })
	}

	let raw: ApiResponse<null>

	try {
		raw = await res.json()
	} catch (error) {
		throw new NetworkRequestError(`Invalid server response: ${endpoint} (HTTP ${res.status})`, {
			cause: error,
		})
	}

	if (!res.ok || !raw.success) {
		throw new NebulaError(raw.error?.message ?? `Request failed: ${endpoint} (HTTP ${res.status})`)
	}

	return raw
}
