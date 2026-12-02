import { Router } from 'express'
import type { Nebula as CoreNebula } from '@nebula-sdk/core'

import { asyncHandler } from '../utils/async-handler.js'
import { getParam } from '../utils/getParam.js'

export function createDeviceRouter(core: CoreNebula): Router {
	const router = Router()

	// Get all devices
	router.get(
		'/',
		asyncHandler(async (_req, res) => {
			const devices = await core.device.getAll()

			res.json({
				success: true,
				data: devices,
			})
		}),
	)

	// Get a device by ID
	router.get(
		'/:id',
		asyncHandler(async (req, res) => {
			const device = await core.device.get(getParam(req.params.id))

			res.json({
				success: true,
				data: device,
			})
		}),
	)

	// Get devices belonging to an application
	router.get(
		'/application/:applicationId',
		asyncHandler(async (req, res) => {
			const devices = await core.device.getDevices(getParam(req.params.applicationId))

			res.json({
				success: true,
				data: devices,
			})
		}),
	)

	// Delete a device
	router.delete(
		'/:id',
		asyncHandler(async (req, res) => {
			await core.device.deleteDevice(getParam(req.params.id))

			res.json({
				success: true,
				message: 'Device deleted successfully',
			})
		}),
	)

	// Revoke a device
	router.patch(
		'/:id/revoke',
		asyncHandler(async (req, res) => {
			await core.device.revokeDevice(getParam(req.params.id))

			res.json({
				success: true,
				message: 'Device revoked successfully',
			})
		}),
	)

	// Restore a device
	router.patch(
		'/:id/restore',
		asyncHandler(async (req, res) => {
			await core.device.restoreDevice(getParam(req.params.id))

			res.json({
				success: true,
				message: 'Device restored successfully',
			})
		}),
	)

	return router
}
