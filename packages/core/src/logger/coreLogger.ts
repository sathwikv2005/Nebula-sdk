import path from 'path'
import { Logger, LoggerConstructor, LoggerOptions } from './logger.js'
import { CoreLogEntry } from '../types/coreLogEntry.js'

export interface CoreLoggerOptions {
	LoggerClass: LoggerConstructor
	loggerOptions: LoggerOptions
	scope: string
}

export class CoreLogger {
	private readonly logger: Logger
	constructor({ LoggerClass, loggerOptions, scope }: CoreLoggerOptions) {
		this.logger = new LoggerClass({
			...loggerOptions,
			dir: path.join(loggerOptions.dir, scope),
		})
	}

	async close(): Promise<void> {
		await this.logger.close?.()
	}

	async write(entry: CoreLogEntry): Promise<void> {
		try {
			const normalizedEntry = {
				...entry,
				timestamp: entry.timestamp ?? new Date().toISOString(),
				scope: entry.scope ?? 'core',
			}

			await this.logger.write(JSON.stringify(normalizedEntry))
		} catch (err) {
			this.errorHandler(err)
		}
	}

	private errorHandler(message: unknown): void {
		console.error('[Nebula core] failed to write log: ', message)
	}
}
