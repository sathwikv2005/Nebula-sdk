import { afterAll, beforeAll, beforeEach } from 'vitest'
import mongoose, { type Connection } from 'mongoose'
import { MongoMemoryReplSet } from 'mongodb-memory-server'

import { createNebulaModels, initializeNebulaModels } from '../../src/models.js'

type NebulaModels = ReturnType<typeof createNebulaModels>

export function setupMongooseTestContext() {
	let mongo: MongoMemoryReplSet | undefined
	let connection: Connection | undefined
	let models: NebulaModels | undefined

	beforeAll(async () => {
		const mongo = await MongoMemoryReplSet.create({
			replSet: {
				count: 1,
			},
		})

		connection = await mongoose.createConnection(mongo.getUri()).asPromise()

		models = createNebulaModels(connection)

		await initializeNebulaModels(connection)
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
				throw new Error('Mongoose test connection has not been initialized.')
			}

			return connection
		},

		get models(): NebulaModels {
			if (!models) {
				throw new Error('Mongoose test models have not been initialized.')
			}

			return models
		},
	}
}
