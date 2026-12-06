import { useState } from 'react'
import { RiArrowDownSLine } from 'react-icons/ri'
import { FaComputer } from 'react-icons/fa6'
import { FaMobileAlt } from 'react-icons/fa'
import { IoIosGlobe } from 'react-icons/io'
import { FiTrash2, FiShieldOff, FiShield } from 'react-icons/fi'

import type { Dispatch, SetStateAction } from 'react'
import type { Device } from '../../../types/device'

import { revokeDevice, restoreDevice, deleteDevice } from '../../../lib/api/device'
import { formatDate, getDeviceName } from '../../../utils/dashboard'

import styles from './DeviceItem.module.css'

function getDeviceIcon(platform: string | undefined) {
	switch (platform?.toLowerCase()) {
		case 'windows':
		case 'macos':
		case 'linux':
			return <FaComputer />

		case 'android':
		case 'ios':
			return <FaMobileAlt />

		default:
			return <IoIosGlobe />
	}
}

const STANDARD_DEVICE_FIELDS = new Set(['name', 'platform', 'os', 'osVersion', 'appVersion'])

function formatInfoKey(key: string): string {
	return key
		.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
		.replace(/[_-]+/g, ' ')
		.replace(/^./, (char) => char.toUpperCase())
}

function formatInfoValue(value: unknown): string {
	if (value === null || value === undefined) {
		return 'Not specified'
	}

	if (typeof value === 'boolean') {
		return value ? 'Yes' : 'No'
	}

	if (typeof value === 'object') {
		return JSON.stringify(value, null, 2)
	}

	return String(value)
}

interface DeviceItemProps {
	device: Device
	applicationName: string
	setDevices: Dispatch<SetStateAction<Device[]>>
}

export default function DeviceItem({ device, applicationName, setDevices }: DeviceItemProps) {
	const [expanded, setExpanded] = useState(false)
	const [deleting, setDeleting] = useState(false)
	const [revoking, setRevoking] = useState(false)
	const [restoring, setRestoring] = useState(false)
	const [infoExpanded, setInfoExpanded] = useState(false)

	const additionalInfo = Object.entries(device.info).filter(
		([key]) => !STANDARD_DEVICE_FIELDS.has(key),
	)

	const handleDelete = async () => {
		const confirmed = window.confirm(
			`Are you sure you want to delete this device (${getDeviceName(device)})?`,
		)

		if (!confirmed) return

		setDeleting(true)

		try {
			const success = await deleteDevice(device.id)
			console.log(success)
			if (success) {
				setDevices((prev) => prev.filter((item) => item.id !== device.id))
			} else {
				window.alert('Failed to delete device. Please try again.')
			}
		} catch (error) {
			console.error(error)
			window.alert('Something went wrong while deleting the device.')
		} finally {
			setDeleting(false)
		}
	}

	const handleRevoke = async () => {
		const confirmed = window.confirm(
			`Are you sure you want to revoke this device (${getDeviceName(device)})? It will no longer be able to authenticate.`,
		)

		if (!confirmed) return

		setRevoking(true)

		try {
			const success = await revokeDevice(device.id)

			if (success) {
				setDevices((prev) =>
					prev.map((item) => (item.id === device.id ? { ...item, status: 'revoked' } : item)),
				)
			} else {
				window.alert('Failed to revoke device. Please try again.')
			}
		} catch (error) {
			console.error(error)
			window.alert('Something went wrong while revoking the device.')
		} finally {
			setRevoking(false)
		}
	}

	const handleRestore = async () => {
		const confirmed = window.confirm(
			`Are you sure you want to restore this device (${getDeviceName(device)})? It will be allowed to authenticate again.`,
		)

		if (!confirmed) return

		setRestoring(true)

		try {
			const success = await restoreDevice(device.id)

			if (success) {
				setDevices((prev) =>
					prev.map((item) => (item.id === device.id ? { ...item, status: 'active' } : item)),
				)
			} else {
				window.alert('Failed to restore device. Please try again.')
			}
		} catch (error) {
			console.error(error)
			window.alert('Something went wrong while restoring the device.')
		} finally {
			setRestoring(false)
		}
	}

	return (
		<div className={styles.listItem}>
			<button
				type="button"
				className={styles.itemButton}
				onClick={() => setExpanded((prev) => !prev)}
				aria-expanded={expanded}
			>
				<div className={styles.itemIcon}>{getDeviceIcon(device.info.platform)}</div>

				<div className={styles.itemDetails}>
					<strong>{getDeviceName(device)}</strong>
					<span>ID: {device.id}</span>
				</div>

				<div className={styles.deviceMeta}>
					<span
						className={`${styles.status} ${
							device.status === 'active' ? styles.statusActive : styles.statusRevoked
						}`}
					>
						{device.status}
					</span>

					<span className={styles.itemDate}>
						{formatDate(device.lastAuthenticatedAt ?? device.createdAt)}
					</span>
				</div>

				<span className={`${styles.chevron} ${expanded ? styles.chevronExpanded : ''}`}>
					<RiArrowDownSLine />
				</span>
			</button>

			{expanded && (
				<div className={styles.expandedContent}>
					<div className={styles.detailsGrid}>
						<div className={styles.detail}>
							<span>Platform</span>
							<strong>{device.info.platform}</strong>
						</div>

						<div className={styles.detail}>
							<span>Operating System</span>
							<strong>{device.info.os}</strong>
						</div>

						<div className={styles.detail}>
							<span>OS Version</span>
							<strong>{device.info.osVersion}</strong>
						</div>

						<div className={styles.detail}>
							<span>App Version</span>
							<strong>{device.info.appVersion}</strong>
						</div>

						<div className={styles.detail}>
							<span>Enrolled</span>
							<strong>{formatDate(device.createdAt)}</strong>
						</div>

						<div className={styles.detail}>
							<span>Last Authenticated</span>
							<strong>
								{device.lastAuthenticatedAt ? formatDate(device.lastAuthenticatedAt) : 'Never'}
							</strong>
						</div>

						<div className={styles.detail}>
							<span>Application</span>
							<strong>{applicationName}</strong>
						</div>

						<div className={styles.detail}>
							<span>Application ID</span>
							<strong>{device.applicationId}</strong>
						</div>

						<div className={`${styles.detail} ${styles.fullWidth}`}>
							<span>Public Key</span>
							<strong className={styles.publicKey}>{device.publicKey}</strong>
						</div>
					</div>

					{additionalInfo.length > 0 && (
						<div className={styles.additionalInfo}>
							<button
								type="button"
								className={styles.additionalInfoButton}
								onClick={() => setInfoExpanded((prev) => !prev)}
								aria-expanded={infoExpanded}
							>
								<div className={styles.additionalInfoTitle}>
									<span>Additional Information</span>

									<span className={styles.infoCount}>{additionalInfo.length}</span>
								</div>

								<span className={`${styles.chevron} ${infoExpanded ? styles.chevronExpanded : ''}`}>
									<RiArrowDownSLine />
								</span>
							</button>

							{infoExpanded && (
								<div className={styles.additionalInfoGrid}>
									{additionalInfo.map(([key, value]) => {
										const isObject = value !== null && typeof value === 'object'

										return (
											<div
												key={key}
												className={`${styles.detail} ${isObject ? styles.fullWidth : ''}`}
											>
												<span>{formatInfoKey(key)}</span>

												{isObject ? (
													<pre className={styles.infoObject}>{formatInfoValue(value)}</pre>
												) : (
													<strong>{formatInfoValue(value)}</strong>
												)}
											</div>
										)
									})}
								</div>
							)}
						</div>
					)}

					<div className={styles.actions}>
						{device.status === 'active' ? (
							<button
								type="button"
								className={styles.revokeButton}
								onClick={handleRevoke}
								disabled={revoking || deleting || restoring}
							>
								<FiShieldOff />
								{revoking ? 'Revoking...' : 'Revoke Device'}
							</button>
						) : (
							<button
								type="button"
								className={styles.restoreButton}
								onClick={handleRestore}
								disabled={restoring || deleting || revoking}
							>
								<FiShield />
								{restoring ? 'Restoring...' : 'Restore Device'}
							</button>
						)}

						<button
							type="button"
							className={styles.deleteButton}
							onClick={handleDelete}
							disabled={deleting || revoking || restoring}
						>
							<FiTrash2 />
							{deleting ? 'Deleting...' : 'Delete Device'}
						</button>
					</div>
				</div>
			)}
		</div>
	)
}
