const path = require('node:path')

module.exports = function (api) {
	api.cache(false)

	return {
		presets: ['module:@react-native/babel-preset'],
		plugins: [
			[
				require.resolve('react-native-dotenv'),
				{
					moduleName: '@env',
					path: path.resolve(__dirname, '.env'),
					allowUndefined: false,
				},
			],
		],
	}
}
