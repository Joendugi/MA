import React from 'react';
import { Button, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../context/AuthContext';
import { getStatus } from '../api/client';

const SettingsScreen = () => {
  const { logout } = useAuth();
  const [status, setStatus] = React.useState<string>('unknown');

  const refreshStatus = async () => {
    try {
      const data = await getStatus();
      setStatus(`${data.status} • ${data.adapter} • ${data.environment}`);
    } catch (err) {
      console.error('Failed to fetch status', err);
      setStatus('error');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Gateway Status</Text>
      <Text style={styles.status}>{status}</Text>
      <View style={styles.actions}>
        <Button title="Refresh" onPress={refreshStatus} />
      </View>
      <View style={styles.actions}>
        <Button title="Sign Out" color="#ef4444" onPress={logout} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    backgroundColor: '#020617',
  },
  heading: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  status: {
    color: '#94a3b8',
    marginBottom: 24,
  },
  actions: {
    marginBottom: 12,
  },
});

export default SettingsScreen;
