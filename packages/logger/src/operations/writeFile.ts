import type { FileHandle } from 'node:fs/promises'

export async function writeFile(file: FileHandle, message: string): Promise<void> {
	await file.appendFile(`${message}\n`, 'utf8')
}
