import { Text, View, StyleSheet } from 'react-native'
import { multiply } from '@nebula-sdk/react-native'

export default function App() {
	return (
		<View style={styles.container}>
			<Text style={styles.text}>Result: {multiply(3, 7)}</Text>
		</View>
	)
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		alignItems: 'center',
		justifyContent: 'center',
		backgroundColor: '#000000',
	},
	text: {
		color: '#ffffff',
		fontSize: 24,
	},
})
