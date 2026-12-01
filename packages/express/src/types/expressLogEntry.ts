export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export interface ExpressLogEntry {
	timestamp?: string
	level: LogLevel
	scope?: 'express'
	service: string
	event: string
	message: string
	metadata?: Record<string, unknown>
}
