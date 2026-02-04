import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { getContacts } from '../api/client';
import type { Contact } from '../api/types';
import type { RootStackParamList } from '../navigation/types';

const ContactsScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadContacts = useCallback(async () => {
    setError(null);
    try {
      const data = await getContacts();
      setContacts(data.contacts);
    } catch (err) {
      console.error('Failed to load contacts', err);
      setError('Unable to load contacts');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadContacts();
  }, [loadContacts]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadContacts();
  }, [loadContacts]);

  const handleSelect = (contact: Contact) => {
    navigation.navigate('Chat', {
      contactId: contact.matrixId,
      contactName: contact.phone,
    });
  };

  if (loading) {
    return (
      <View style={styles.center}> 
        <ActivityIndicator size="large" color="#22d3ee" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FlatList
        data={contacts}
        keyExtractor={(item) => item.matrixId}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.listItem}
            onPress={() => handleSelect(item)}
          >
            <Text style={styles.listTitle}>{item.phone}</Text>
            <Text style={styles.listSubtitle}>{item.matrixId}</Text>
          </TouchableOpacity>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No contacts configured.</Text>}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#020617',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#020617',
  },
  error: {
    color: '#f87171',
    padding: 16,
    textAlign: 'center',
  },
  listItem: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1e293b',
  },
  listTitle: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '600',
  },
  listSubtitle: {
    color: '#94a3b8',
    fontSize: 13,
    marginTop: 2,
  },
  empty: {
    color: '#94a3b8',
    padding: 24,
    textAlign: 'center',
  },
});

export default ContactsScreen;
