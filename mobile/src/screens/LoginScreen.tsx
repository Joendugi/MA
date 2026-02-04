import React, { useState } from 'react';
import { ActivityIndicator, Button, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAuth } from '../context/AuthContext';

const LoginScreen = () => {
  const { login } = useAuth();
  const [matrixUser, setMatrixUser] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    if (!matrixUser || !password) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await login(matrixUser, password);
    } catch (err) {
      console.error('Matrix login failed', err);
      setError('Login failed, please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Matrix SMS Gateway</Text>
      <TextInput
        style={styles.input}
        placeholder="Matrix Username"
        value={matrixUser}
        onChangeText={setMatrixUser}
        autoCapitalize="none"
      />
      <TextInput
        style={styles.input}
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button
        title={loading ? 'Signing In...' : 'Sign In'}
        onPress={handleLogin}
        disabled={!matrixUser || !password || loading}
      />
      {loading ? <ActivityIndicator color="#22d3ee" style={{ marginTop: 16 }} /> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    backgroundColor: '#0f172a',
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    color: '#e2e8f0',
    marginBottom: 16,
    textAlign: 'center',
  },
  input: {
    backgroundColor: '#1e293b',
    color: '#f8fafc',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  error: {
    color: '#f87171',
    marginBottom: 12,
    textAlign: 'center',
  },
});

export default LoginScreen;
