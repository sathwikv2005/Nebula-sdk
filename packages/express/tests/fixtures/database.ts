import { afterAll, beforeAll, beforeEach } from 'vitest'
import mongoose, { type Connection } from 'mongoose'
import { MongoMemoryReplSet } from 'mongodb-memory-server'

export function setupExpressTestDatabase() {
	let mongo: MongoMemoryReplSet | undefined
	let connection: Connection | undefined

	beforeAll(async () => {
		mongo = await MongoMemoryReplSet.create({
			replSet: {
				count: 1,
			},
		})

		connection = await mongoose.createConnection(mongo.getUri()).asPromise()
	}, 600_000)

	beforeEach(async () => {
		if (!connection) return

		await Promise.all(Object.values(connection.models).map((model) => model.deleteMany({}).exec()))
	})

	afterAll(async () => {
		try {
			await connection?.close()
		} finally {
			await mongo?.stop()
		}
	})

	return {
		get connection(): Connection {
			if (!connection) {
				throw new Error('Express test database connection has not been initialized.')
			}

			return connection
		},
	}
}
