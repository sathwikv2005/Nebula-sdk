import { useState } from 'react'
import { View, Text, Button, ScrollView, StyleSheet } from 'react-native'

import { keyManager } from '@nebula-sdk/react-native'

const ALIAS = 'test-device'
const CHALLENGE = 'nebula-test-challenge'

export default function App() {
	const [output, setOutput] = useState('')
	const [busy, setBusy] = useState(false)

	async function execute(operation: () => Promise<unknown>) {
		setBusy(true)

		try {
			const result = await operation()

			setOutput(JSON.stringify(result, null, 2))
		} catch (error) {
			setOutput(String(error))
		} finally {
			setBusy(false)
		}
	}

	return (
		<View style={styles.container}>
			<Text style={styles.title}>Nebula Key Manager</Text>

			<View style={styles.actions}>
				<Button
					title="Generate Key"
					disabled={busy}
					onPress={() => execute(() => keyManager.generateKey(ALIAS))}
				/>

				<Button
					title="Get Public Key"
					disabled={busy}
					onPress={() => execute(() => keyManager.getPublicKey(ALIAS))}
				/>

				<Button
					title="Sign Challenge"
					disabled={busy}
					onPress={() => execute(() => keyManager.sign(ALIAS, CHALLENGE))}
				/>

				<Button
					title="Check Key"
					disabled={busy}
					onPress={() => execute(() => keyManager.hasKey(ALIAS))}
				/>

				<Button
					title="Check Hardware Backing"
					disabled={busy}
					onPress={() => execute(() => keyManager.isHardwareBacked(ALIAS))}
				/>

				<Button
					title="Delete Key"
					color="#ff5263"
					disabled={busy}
					onPress={() => execute(() => keyManager.deleteKey(ALIAS))}
				/>
			</View>

			<ScrollView style={styles.output}>
				<Text selectable style={styles.outputText}>
					{busy ? 'Processing...' : output}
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
		marginBottom: 24,
	},
	actions: {
		gap: 12,
	},
	output: {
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
