module.exports = {
  preset: 'react-native',
  setupFiles: ['<rootDir>/jest.setup.js'],
  transformIgnorePatterns: [
    'node_modules/(?!(react-native'
      + '|@react-native'
      + '|@react-navigation/native'
      + '|@react-navigation/.*'
      + '|react-native-safe-area-context'
      + '|react-native-gesture-handler'
      + '|matrix-js-sdk'
    + ')/)',
  ],
};
