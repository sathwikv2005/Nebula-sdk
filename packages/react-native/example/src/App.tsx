import { useState } from 'react'
import { View, Text, Button, ScrollView, StyleSheet } from 'react-native'

import { Nebula } from '@nebula-sdk/react-native'

const DOMAIN = 'https://nebula.example.com'
const CHALLENGE = 'nebula-test-challenge'

const nebula = new Nebula({
	domain: DOMAIN,
})

export default function App() {
	const [output, setOutput] = useState('')
	const [busy, setBusy] = useState(false)

	async function execute(operation: () => Promise<unknown>) {
		setBusy(true)

		try {
			const result = await operation()

			setOutput(JSON.stringify(result, null, 2))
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
				<Button
					title="Sign Challenge"
					disabled={busy}
					onPress={() => execute(() => nebula.sign(CHALLENGE))}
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
		marginBottom: 8,
	},
	domain: {
		color: '#a0a0a0',
		fontSize: 14,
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
