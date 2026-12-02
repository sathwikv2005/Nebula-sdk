import type { Connection } from 'mongoose'

import { Nebula } from '../../src/nebula.js'
import type { TestNebulaOptions } from './config.js'

export function createTestNebula(connection: Connection, options: TestNebulaOptions): Nebula {
	return new Nebula({
		...options,
		connection,
	})
}
