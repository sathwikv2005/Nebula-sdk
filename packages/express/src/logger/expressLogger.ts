import path from 'node:path'
import { Logger, LoggerConstructor, LoggerOptions } from '@nebula-sdk/core'
import { ExpressLogEntry } from '../types/expressLogEntry.js'

export interface ExpressLoggerOptions {
	LoggerClass: LoggerConstructor
	loggerOptions: LoggerOptions
	scope: string
}

export class ExpressLogger {
	private readonly logger: Logger
	private readonly scope: string

	constructor({ LoggerClass, loggerOptions, scope }: ExpressLoggerOptions) {
		this.scope = scope
		this.logger = new LoggerClass({
			...loggerOptions,
			dir: path.join(loggerOptions.dir, this.scope),
		})
	}

	async close(): Promise<void> {
		await this.logger.close?.()
	}

	async write(entry: ExpressLogEntry): Promise<void> {
		try {
			const normalizedEntry = {
				...entry,
				timestamp: entry.timestamp ?? new Date().toISOString(),
				scope: entry.scope ?? this.scope,
			}

			await this.logger.write(JSON.stringify(normalizedEntry))
		} catch (err) {
			this.errorHandler(err)
		}
	}

	private errorHandler(message: unknown): void {
		console.error(`[Nebula ${this.scope}] failed to write log: `, message)
	}
}
