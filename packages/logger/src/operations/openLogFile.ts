import { mkdir, open, type FileHandle } from 'node:fs/promises'
import path from 'node:path'
import { FILE_EXTENSION, FILE_PREFIX } from '../constants'

export async function openLogFile(dir: string, date: string): Promise<FileHandle> {
	await mkdir(dir, { recursive: true })

	const fileName = FILE_PREFIX + date + FILE_EXTENSION

	const filePath = path.join(dir, fileName)

	return open(filePath, 'a')
}
