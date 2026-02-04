import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Button,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MatrixClient, MatrixEvent } from 'matrix-js-sdk';

import { sendMessage } from '../api/client';
import type { RootStackParamList } from '../navigation/types';
import {
  ensureMatrixClientReady,
  getRoomTimeline,
  loadOlderTimeline,
} from '../services/matrixClient';

type Props = NativeStackScreenProps<RootStackParamList, 'Chat'>;

const ChatScreen = ({ route }: Props) => {
  const contactName = route.params?.contactName ?? 'Unknown';
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [messages, setMessages] = useState<MatrixEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [matrixClient, setMatrixClient] = useState<MatrixClient | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const contactPhone = route.params?.contactName ?? '';
  const draftKey = `draft_${contactPhone || route.params?.contactId || 'unknown'}`;
  const initialDraftLoaded = useRef(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const savedDraft = await AsyncStorage.getItem(draftKey);
        if (active && savedDraft && !initialDraftLoaded.current) {
          setBody(savedDraft);
          initialDraftLoaded.current = true;
        }
      } catch (err) {
        console.warn('Failed to load draft', err);
      }
    })();
    return () => {
      active = false;
    };
  }, [draftKey]);

  useEffect(() => {
    if (!initialDraftLoaded.current) {
      return;
    }
    (async () => {
      try {
        if (body) {
          await AsyncStorage.setItem(draftKey, body);
        } else {
          await AsyncStorage.removeItem(draftKey);
        }
      } catch (err) {
        console.warn('Failed to persist draft', err);
      }
    })();
  }, [body, draftKey]);

  const loadTimeline = useCallback(async () => {
    if (!contactPhone) return;
    setError(null);
    try {
      const { roomId: rid, events, hasMore: more } = await getRoomTimeline(contactPhone, 25);
      setRoomId(rid);
      setMessages(events);
      setHasMore(more);
    } catch (err) {
      console.error('Failed to load timeline', err);
      setError('Unable to load messages. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [contactPhone]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const client = await ensureMatrixClientReady();
        if (!active) return;
        setMatrixClient(client);
        await loadTimeline();
      } catch (err) {
        console.error('Matrix client init failed', err);
        if (active) {
          setError('Failed to connect to homeserver.');
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [loadTimeline]);

  useEffect(() => {
    if (!matrixClient || !roomId) {
      return;
    }

    const handler = (event: MatrixEvent) => {
      if (event.getRoomId() === roomId && event.getType() === 'm.room.message') {
        setMessages((prev) => {
          const alreadyExists = prev.some((existing) => existing.getId() === event.getId());
          if (alreadyExists) return prev;
          return [...prev, event];
        });
      }
    };

    matrixClient.on('event', handler);
    return () => {
      matrixClient.removeListener('event', handler);
    };
  }, [matrixClient, roomId]);

  const handleLoadOlder = async () => {
    if (!roomId) return;
    setLoadingOlder(true);
    setError(null);
    try {
      const { events, hasMore: more } = await loadOlderTimeline(roomId, 25);
      setMessages((prev) => [...events, ...prev]);
      setHasMore(more);
    } catch (err) {
      console.error('Failed to load older messages', err);
      setError('Unable to load older messages.');
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleSend = async () => {
    if (!route.params?.contactId || !body.trim()) {
      return;
    }

    setSending(true);
    setStatus(null);
    try {
      if (roomId && matrixClient) {
        await matrixClient.sendTextMessage(roomId, body);
      }
      await sendMessage({
        targetUserId: route.params.contactId,
        from: contactPhone || 'unknown',
        body,
      });
      setBody('');
      await AsyncStorage.removeItem(draftKey);
      setStatus('Message queued');
    } catch (err) {
      console.error('Failed to send message', err);
      setStatus('Failed to deliver');
    } finally {
      setSending(false);
    }
  };

  const renderMessage = ({ item }: { item: MatrixEvent }) => {
    const isOwn = item.getSender() === matrixClient?.getUserId();
    const timestamp = new Date(item.getTs()).toLocaleTimeString();
    return (
      <View
        style={[styles.messageBubble, isOwn ? styles.messageOwn : styles.messageOther]}
      >
        <Text style={styles.messageBody}>{item.getContent().body}</Text>
        <Text style={styles.messageMeta}>{timestamp}</Text>
      </View>
    );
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
      <Text style={styles.label}>To: {contactName}</Text>
      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
          <Button title="Retry" onPress={() => { setLoading(true); loadTimeline(); }} />
        </View>
      ) : null}
      <FlatList
        data={messages}
        keyExtractor={(item) => item.getId() ?? Math.random().toString()}
        renderItem={renderMessage}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          hasMore ? (
            <View style={styles.loadMoreContainer}>
              <Button
                title={loadingOlder ? 'Loading...' : 'Load earlier messages'}
                onPress={handleLoadOlder}
                disabled={loadingOlder}
              />
            </View>
          ) : null
        }
      />
      <TextInput
        value={body}
        onChangeText={setBody}
        placeholder="Type your message"
        multiline
        style={styles.textInput}
      />
      <Button title={sending ? 'Sending...' : 'Send'} onPress={handleSend} disabled={sending || !body.trim()} />
      {status ? <Text style={styles.status}>{status}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#020617',
  },
  label: {
    color: '#94a3b8',
    marginBottom: 12,
  },
  textInput: {
    minHeight: 120,
    backgroundColor: '#0f172a',
    color: '#f8fafc',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  status: {
    marginTop: 12,
    color: '#38bdf8',
  },
  list: {
    flexGrow: 1,
    gap: 12,
    marginVertical: 16,
  },
  loadMoreContainer: {
    marginBottom: 12,
  },
  messageBubble: {
    padding: 12,
    borderRadius: 8,
    maxWidth: '80%',
  },
  messageOwn: {
    backgroundColor: '#0ea5e9',
    alignSelf: 'flex-end',
  },
  messageOther: {
    backgroundColor: '#1e293b',
    alignSelf: 'flex-start',
  },
  messageBody: {
    color: '#f8fafc',
  },
  messageMeta: {
    color: '#cbd5f5',
    fontSize: 12,
    marginTop: 4,
    textAlign: 'right',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#020617',
  },
  errorBanner: {
    backgroundColor: '#7f1d1d',
    padding: 12,
    borderRadius: 6,
    marginBottom: 12,
  },
  errorText: {
    color: '#fecaca',
    marginBottom: 8,
  },
});

export default ChatScreen;
