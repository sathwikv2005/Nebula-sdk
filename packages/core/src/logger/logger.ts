export interface Logger {
	write(message: string): void | Promise<void>
	close?(): void | Promise<void>
}

export interface LoggerOptions {
	/** The path to the directory where all the logs are stored */
	dir: string
}

export interface LoggerConstructor {
	new (options: LoggerOptions): Logger
}
