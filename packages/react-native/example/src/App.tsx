import { useState } from 'react'
import { View, Text, Button, TextInput, Switch, ScrollView, StyleSheet } from 'react-native'

import { Nebula, getDeviceInfo } from '@nebula-sdk/react-native'
import { NEBULA_SERVER_URL, NEBULA_PROTECTED_PATH } from '@env'

const CHALLENGE = 'nebula-test-challenge'

export default function App() {
	const [output, setOutput] = useState('')
	const [busy, setBusy] = useState(false)
	const [server, setServer] = useState(NEBULA_SERVER_URL)
	const [identity, setIdentity] = useState('')
	const [enrollmentCode, setEnrollmentCode] = useState<string | null>(null)
	const [requireHardwareBackedKeys, setRequireHardwareBackedKeys] = useState(true)

	const [nebula, setNebula] = useState(() => new Nebula())

	const url = server.trim().replace(/\/+$/, '')
	const customIdentity = identity.trim() || undefined
	const deviceIdentity = customIdentity ?? url

	function configureHardwareBackedKeys(required: boolean) {
		setRequireHardwareBackedKeys(required)

		setNebula(
			new Nebula({
				requireHardwareBackedKeys: required,
			}),
		)
	}

	async function execute(name: string, operation: () => Promise<unknown>) {
		if (busy) return

		setBusy(true)

		const start = Date.now()

		try {
			const result = await operation()

			setOutput(
				JSON.stringify(
					{
						operation: name,
						duration: `${Date.now() - start} ms`,
						success: true,
						result: result ?? null,
					},
					null,
					2,
				),
			)
		} catch (error) {
			setOutput(
				JSON.stringify(
					{
						operation: name,
						duration: `${Date.now() - start} ms`,
						success: false,
						error: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
					},
					null,
					2,
				),
			)
		} finally {
			setBusy(false)
		}
	}

	return (
		<ScrollView
			style={styles.container}
			contentContainerStyle={styles.content}
			keyboardShouldPersistTaps="handled"
		>
			<Text style={styles.title}>Nebula SDK</Text>
			<Text style={styles.subtitle}>Integration Test Application</Text>

			{/* Configuration */}

			<Text style={styles.section}>Configuration</Text>

			<Text style={styles.label}>Server URL</Text>

			<TextInput
				style={styles.input}
				value={server}
				onChangeText={setServer}
				autoCapitalize="none"
				autoCorrect={false}
				editable={!busy}
				placeholder="http://192.168.137.1:9001"
				placeholderTextColor="#686868"
				keyboardType="url"
			/>

			<Text style={styles.label}>Custom Identity (Optional)</Text>

			<TextInput
				style={styles.input}
				value={identity}
				onChangeText={setIdentity}
				autoCapitalize="none"
				autoCorrect={false}
				editable={!busy}
				placeholder="Defaults to server origin"
				placeholderTextColor="#686868"
			/>

			<View style={styles.switchRow}>
				<Text style={styles.label}>Require hardware-backed keys</Text>

				<Switch
					value={requireHardwareBackedKeys}
					onValueChange={configureHardwareBackedKeys}
					disabled={busy}
				/>
			</View>

			{/* Enrollment */}

			<Text style={styles.section}>Enrollment</Text>

			<Button
				title="Request Enrollment"
				disabled={busy}
				onPress={() =>
					execute('requestEnrollment', async () => {
						setEnrollmentCode(null)

						const code = await nebula.requestEnrollment(url, customIdentity)

						setEnrollmentCode(code)

						return {
							code,
							identity: deviceIdentity,
							server: url,
						}
					})
				}
			/>

			{enrollmentCode !== null && (
				<View style={styles.codeContainer}>
					<Text style={styles.label}>Enrollment Code</Text>

					<Text selectable style={styles.code}>
						{enrollmentCode}
					</Text>

					<Text style={styles.label}>Approve this request in the Nebula dashboard.</Text>
				</View>
			)}

			<Button
				title="Check Local Enrollment"
				disabled={busy}
				onPress={() =>
					execute('isEnrolled', async () => ({
						enrolled: await nebula.isEnrolled(deviceIdentity),
					}))
				}
			/>

			{/* Authentication */}

			<Text style={styles.section}>Authentication</Text>

			<Button
				title="Login"
				disabled={busy}
				onPress={() =>
					execute('login', async () => {
						const token = await nebula.login(url, undefined, customIdentity)

						return {
							authenticated: true,
							tokenLength: token.length,
						}
					})
				}
			/>

			<Button
				title="Force Login"
				disabled={busy}
				onPress={() =>
					execute('forceLogin', async () => {
						const token = await nebula.forceLogin(url, undefined, customIdentity)

						return {
							authenticated: true,
							tokenLength: token.length,
						}
					})
				}
			/>

			<Button
				title="Check Cached Session"
				disabled={busy}
				onPress={() =>
					execute('isLoggedIn', async () => ({
						loggedIn: await nebula.isLoggedIn(url, customIdentity),
					}))
				}
			/>

			<Button
				title="Fetch Protected Endpoint"
				disabled={busy}
				onPress={() =>
					execute('fetch', async () => {
						const response = await nebula.fetch(
							`${url}${NEBULA_PROTECTED_PATH}`,
							{
								method: 'GET',
							},
							customIdentity,
						)

						const text = await response.text()

						let body: unknown = text

						try {
							body = JSON.parse(text)
						} catch {
							// Response is not JSON.
						}

						return {
							ok: response.ok,
							status: response.status,
							body,
						}
					})
				}
			/>

			{/* Key operations */}

			<Text style={styles.section}>Key Operations</Text>

			<Button
				title="Check Key Exists"
				disabled={busy}
				onPress={() =>
					execute('keyExists', async () => ({
						exists: await nebula.keyExists(deviceIdentity),
					}))
				}
			/>

			<Button
				title="Get Public Key"
				disabled={busy}
				onPress={() => execute('getPublicKey', () => nebula.getPublicKey(deviceIdentity))}
			/>

			<Button
				title="Check Hardware Backed"
				disabled={busy}
				onPress={() =>
					execute('isHardwareBacked', async () => ({
						hardwareBacked: await nebula.isHardwareBacked(deviceIdentity),
					}))
				}
			/>

			<Button
				title="Sign Challenge"
				disabled={busy}
				onPress={() => execute('sign', () => nebula.sign(deviceIdentity, CHALLENGE))}
			/>

			{/* Device information */}

			<Text style={styles.section}>Device Information</Text>

			<Button
				title="Get Device Info"
				disabled={busy}
				onPress={() => execute('getDeviceInfo', getDeviceInfo)}
			/>

			{/* Cleanup */}

			<Text style={styles.section}>Device Management</Text>

			<Button
				title="Forget Device"
				color="#ff5263"
				disabled={busy}
				onPress={() =>
					execute('forget', async () => {
						await nebula.forget(deviceIdentity)

						setEnrollmentCode(null)

						return {
							keyExists: await nebula.keyExists(deviceIdentity),
							enrolled: await nebula.isEnrolled(deviceIdentity),
							loggedIn: await nebula.isLoggedIn(url, customIdentity),
						}
					})
				}
			/>

			{/* Output */}

			<View style={styles.outputHeader}>
				<Text style={styles.section}>Output</Text>

				<Button title="Clear" disabled={busy} onPress={() => setOutput('')} />
			</View>

			<View style={styles.output}>
				<Text selectable style={styles.outputText}>
					{busy ? 'Processing...' : output || 'No operation executed.'}
				</Text>
			</View>
		</ScrollView>
	)
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: '#000000',
	},
	content: {
		padding: 20,
		paddingTop: 70,
		paddingBottom: 50,
		gap: 12,
	},
	title: {
		color: '#00ffd5',
		fontSize: 26,
		fontWeight: 'bold',
	},
	subtitle: {
		color: '#a0a0a0',
		fontSize: 14,
		marginBottom: 12,
	},
	section: {
		color: '#00ffd5',
		fontSize: 16,
		fontWeight: '600',
		marginTop: 16,
	},
	label: {
		color: '#a0a0a0',
		fontSize: 13,
	},
	input: {
		backgroundColor: '#181616',
		borderColor: '#303030',
		borderWidth: 1,
		borderRadius: 8,
		padding: 12,
		color: '#ffffff',
		fontSize: 14,
	},
	switchRow: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
	},
	codeContainer: {
		backgroundColor: '#181616',
		borderColor: '#00ffd5',
		borderWidth: 1,
		borderRadius: 8,
		padding: 20,
		alignItems: 'center',
		gap: 12,
	},
	code: {
		color: '#00ffd5',
		fontSize: 36,
		fontWeight: 'bold',
		letterSpacing: 6,
	},
	outputHeader: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
	},
	output: {
		backgroundColor: '#181616',
		borderRadius: 8,
		padding: 16,
		minHeight: 150,
	},
	outputText: {
		color: '#ffffff',
		fontFamily: 'monospace',
		fontSize: 13,
	},
})
