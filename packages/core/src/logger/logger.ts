export interface Logger {
	write(message: string): void | Promise<void>
	close?(): void | Promise<void>
}
