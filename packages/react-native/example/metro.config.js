const path = require('path')
const { getDefaultConfig } = require('@react-native/metro-config')

const config = getDefaultConfig(__dirname)

config.watchFolders = [path.resolve(__dirname, '../../..')]

module.exports = config
