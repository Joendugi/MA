import 'react-native-gesture-handler/jestSetup';

jest.mock('react-native-get-random-values', () => ({}));

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

jest.mock('react-native-config', () => ({
  GATEWAY_BASE_URL: 'http://localhost:9000',
  API_SHARED_SECRET: 'test-secret',
  MATRIX_HOMESERVER_URL: 'http://localhost:8008',
}));

jest.mock('matrix-js-sdk');
