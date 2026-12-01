import path from 'path'
import { Logger, LoggerConstructor, LoggerOptions } from './logger.js'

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
}
