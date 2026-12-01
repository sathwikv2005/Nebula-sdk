export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export interface CoreLogEntry {
	timestamp?: string
	level: LogLevel
	scope?: 'core'
	service: string
	event: string
	message: string
	metadata?: Record<string, unknown>
}
