declare module 'react-native-config' {
  interface NativeConfig {
    GATEWAY_BASE_URL?: string;
    API_SHARED_SECRET?: string;
    MATRIX_HOMESERVER_URL?: string;
    [key: string]: string | undefined;
  }

  const Config: NativeConfig;
  export default Config;
}
