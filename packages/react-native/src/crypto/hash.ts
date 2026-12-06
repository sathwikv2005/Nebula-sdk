import NativeNebula from '../NativeNebula'

export function hash(data: string): Promise<string> {
	return NativeNebula.sha256(data)
}
