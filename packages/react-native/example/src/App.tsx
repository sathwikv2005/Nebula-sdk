import { useState } from 'react'
import { View, Text, Button, ScrollView, StyleSheet } from 'react-native'

import { Nebula, getDeviceInfo } from '@nebula-sdk/react-native'

const DOMAIN = 'https://nebula.example.com'
const CHALLENGE = 'nebula-test-challenge'

const nebula = new Nebula()

export default function App() {
	const [output, setOutput] = useState('')
	const [busy, setBusy] = useState(false)

	async function execute(operation: () => Promise<unknown>) {
		setBusy(true)

		try {
			const start = Date.now()
			const result = await operation()
			const duration = Date.now() - start

			setOutput(
				JSON.stringify(
					{
						duration: `${duration} ms`,
						result,
					},
					null,
					2,
				),
			)
		} catch (error) {
			setOutput(error instanceof Error ? `${error.name}: ${error.message}` : String(error))
		} finally {
			setBusy(false)
		}
	}

	return (
		<View style={styles.container}>
			<Text style={styles.title}>Nebula SDK</Text>
			<Text style={styles.domain}>{DOMAIN}</Text>

			<View style={styles.actions}>
				<Text style={styles.section}>Key Operations</Text>

				<Button
					title="Sign Challenge"
					disabled={busy}
					onPress={() => execute(() => nebula.sign(DOMAIN, CHALLENGE))}
				/>

				<Text style={styles.section}>Device Information</Text>

				<Button title="Get Device Info" disabled={busy} onPress={() => execute(getDeviceInfo)} />

				<Button
					title="Test Device Info"
					disabled={busy}
					onPress={() =>
						execute(async () => {
							const info = await getDeviceInfo()

							const tests = {
								name: typeof info.name === 'string' && info.name.length > 0,

								platform: info.platform === 'android' || info.platform === 'ios',

								os: typeof info.os === 'string' && info.os.length > 0,

								osVersion: typeof info.osVersion === 'string' && info.osVersion.length > 0,

								appVersion: typeof info.appVersion === 'string' && info.appVersion.length > 0,

								model: typeof info.model === 'string' && info.model.length > 0,

								manufacturer: typeof info.manufacturer === 'string' && info.manufacturer.length > 0,

								architecture: typeof info.architecture === 'string' && info.architecture.length > 0,

								totalMemory: typeof info.totalMemory === 'number' && info.totalMemory > 0,

								cpuCount:
									typeof info.cpuCount === 'number' &&
									Number.isInteger(info.cpuCount) &&
									info.cpuCount > 0,

								bundleId: typeof info.bundleId === 'string' && info.bundleId.length > 0,

								isEmulator: typeof info.isEmulator === 'boolean',

								isTablet: typeof info.isTablet === 'boolean',
							}

							return {
								passed: Object.values(tests).every(Boolean),
								totalTests: Object.keys(tests).length,
								passedTests: Object.values(tests).filter(Boolean).length,
								tests,
								deviceInfo: info,
							}
						})
					}
				/>
			</View>

			<ScrollView style={styles.output}>
				<Text selectable style={styles.outputText}>
					{busy ? 'Processing...' : output || 'No operation executed.'}
				</Text>
			</ScrollView>
		</View>
	)
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: '#000000',
		padding: 20,
		paddingTop: 70,
	},
	title: {
		color: '#00ffd5',
		fontSize: 24,
		fontWeight: 'bold',
		marginBottom: 8,
	},
	domain: {
		color: '#a0a0a0',
		fontSize: 14,
		marginBottom: 24,
	},
	section: {
		color: '#00ffd5',
		fontSize: 14,
		fontWeight: '600',
		marginTop: 8,
	},
	actions: {
		gap: 12,
	},
	output: {
		flex: 1,
		backgroundColor: '#181616',
		borderRadius: 8,
		padding: 16,
		marginTop: 24,
	},
	outputText: {
		color: '#ffffff',
		fontFamily: 'monospace',
		fontSize: 13,
	},
})
