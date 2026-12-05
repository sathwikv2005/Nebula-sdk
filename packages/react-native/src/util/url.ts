import { InvalidURLError } from '../errors'

export function getOrigin(url: string): string {
	let parsed: URL

	url = url.trim()

	if (!/^[a-z][a-z\d+.-]*:\/\//i.test(url)) {
		url = `https://${url}`
	}

	try {
		parsed = new URL(url)
	} catch {
		throw new InvalidURLError('Invalid server URL.')
	}

	if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
		throw new InvalidURLError('Unsupported server protocol.')
	}

	return parsed.origin
}
