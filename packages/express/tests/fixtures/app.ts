import express, { type Express } from 'express'
import request from 'supertest'

import type {} from '../../src/types/express.js'

export function createTestApp(): Express {
	const app = express()

	app.use(express.json())

	return app
}

export function createTestClient(app: Express) {
	return request(app)
}
