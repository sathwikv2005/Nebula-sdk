import type { FileHandle } from 'node:fs/promises'

import type { Logger as ILogger } from '@nebula-sdk/core'
import type { LoggerOptions } from './types/options.js'

import { openLogFile } from './operations/openLogFile.js'
import { writeFile } from './operations/writeFile.js'

export default class Logger implements ILogger {
	private file?: FileHandle
	private fileDate?: string

	private queue: Promise<void> = Promise.resolve()
	private closed = false
	private closePromise?: Promise<void>

	constructor(private readonly options: LoggerOptions) {}

	async write(message: string): Promise<void> {
		if (this.closed) {
			throw new Error('Logger is closed')
		}

		const operation = this.queue.then(() => this.append(message))

		this.queue = operation.catch((error: unknown) => {
			this.handleError('Failed to write log', error)
		})

		return operation
	}

	close(): Promise<void> {
		if (this.closePromise) {
			return this.closePromise
		}

		this.closed = true

		this.closePromise = this.queue.then(() => this.closeFile())

		return this.closePromise
	}

	private async append(message: string): Promise<void> {
		const date = this.getCurrentDate()

		if (!this.file || this.fileDate !== date) {
			await this.rotateFile(date)
		}

		await writeFile(this.file!, message)
	}

	private getCurrentDate(): string {
		return new Date().toISOString().slice(0, 10)
	}

	private async rotateFile(date: string): Promise<void> {
		const newFile = await openLogFile(this.options.dir, date)
		const previousFile = this.file

		this.file = newFile
		this.fileDate = date

		await previousFile?.close()
	}

	private async closeFile(): Promise<void> {
		try {
			await this.file?.close()
		} finally {
			this.file = undefined
			this.fileDate = undefined
		}
	}

	private handleError(context: string, error: unknown): void {
		console.warn(`[Nebula Logger] ${context}:`, error)
	}
}
