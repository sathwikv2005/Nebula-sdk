import NativeNebula from '../NativeNebula'

export function randomInt(min: number, max: number): Promise<number> {
	return NativeNebula.randomInt(min, max)
}

export function randomBytes(length: number): Promise<string> {
	return NativeNebula.randomBytes(length)
}

export function randomUUID(): Promise<string> {
	return NativeNebula.randomUUID()
}
