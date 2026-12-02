import type { RequestHandler } from 'express'
import type { SessionWithDevice } from '@nebula-sdk/core'

import { NebulaExpressError } from '../errors/expressError.js'
import { NebulaExpressErrorCode } from '../errors/errorCode.js'
import type { NebulaExpressSession } from '../types/nebulaExpressSession.js'
import type { ExpressLogger } from '../logger/expressLogger.js'

type SessionValidator = (token: string) => Promise<SessionWithDevice>

export function createAuthDeviceMiddleware(
	validateSession: SessionValidator,
	logger?: ExpressLogger,
): RequestHandler {
	return async (req, _res, next) => {
		const token = req.get('X-Nebula-Token')

		const requestMetadata = {
			method: req.method,
			route: req.originalUrl,
			ip: req.ip,
		}

		if (!token) {
			return next(
				new NebulaExpressError(
					'Authentication required.',
					NebulaExpressErrorCode.AUTHENTICATION_REQUIRED,
				),
			)
		}

		try {
			const sessionData = await validateSession(token)

			const session: NebulaExpressSession = sessionData.session

			req.nebula ??= {}
			req.nebula.session = session
			req.nebula.device = sessionData.device

			await logger?.write({
				level: 'debug',
				service: 'express',
				event: 'request.authenticated',
				message: 'A request was successfully authenticated.',
				metadata: {
					...requestMetadata,
					deviceId: sessionData.device?.id,
					applicationId: sessionData.device?.applicationId,
					sessionId: session.id,
				},
			})

			next()
		} catch (error) {
			next(error)
		}
	}
}
