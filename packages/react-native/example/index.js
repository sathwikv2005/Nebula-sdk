import { AppRegistry } from 'react-native'
import { name as appName } from './app.json'

console.log('Registering application:', appName)

AppRegistry.registerComponent(appName, () => {
	try {
		return require('./src/App').default
	} catch (error) {
		console.error('Failed to load App:', error)
		throw error
	}
})
