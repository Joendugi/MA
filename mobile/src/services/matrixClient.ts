import 'react-native-get-random-values';
import AsyncStorage from '@react-native-async-storage/async-storage';
import matrixcs, { MatrixClient, MatrixEvent } from 'matrix-js-sdk';
import Config from 'react-native-config';

const STORAGE_KEY = 'matrix_session';
let clientStarted = false;
let startPromise: Promise<void> | null = null;

const ensureHomeserver = () => {
  if (!Config.MATRIX_HOMESERVER_URL) {
    throw new Error('MATRIX_HOMESERVER_URL is not configured.');
  }
  return Config.MATRIX_HOMESERVER_URL.replace(/\/$/, '');
};

const homeserverHost = () => {
  const url = new URL(ensureHomeserver());
  return url.host.split(':')[0];
};

const sanitizePhone = (phone: string) => phone.replace(/[^0-9]/g, '');
const isMessageEvent = (event?: MatrixEvent) => event?.getType?.() === 'm.room.message';
const filterMessageEvents = (events: MatrixEvent[] = []) => events.filter(isMessageEvent);

export interface LoginParams {
  username: string;
  password: string;
}

export interface SessionData {
  accessToken: string;
  userId: string;
  deviceId?: string;
}

let client: MatrixClient | null = null;

export const getMatrixClient = () => {
  if (!client) {
    client = matrixcs.createClient({ baseUrl: ensureHomeserver() });
  }
  return client;
};

export const login = async ({ username, password }: LoginParams) => {
  const matrixClient = getMatrixClient();
  const response = await matrixClient.login('m.login.password', {
    user: username,
    password,
  });

  await AsyncStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      accessToken: response.access_token,
      userId: response.user_id,
      deviceId: response.device_id,
    } satisfies SessionData),
  );

  client = matrixcs.createClient({
    baseUrl: ensureHomeserver(),
    accessToken: response.access_token,
    userId: response.user_id,
    deviceId: response.device_id,
  });

  return client;
};

export const tryRestoreSession = async () => {
  const stored = await AsyncStorage.getItem(STORAGE_KEY);
  if (!stored) return null;

  const session: SessionData = JSON.parse(stored);
  client = matrixcs.createClient({
    baseUrl: ensureHomeserver(),
    accessToken: session.accessToken,
    userId: session.userId,
    deviceId: session.deviceId,
  });
  return client;
};

export const logout = async () => {
  try {
    const matrixClient = getMatrixClient();
    await matrixClient.logout();
    await matrixClient.stopClient();
  } catch (err) {
    console.warn('Matrix logout failed (ignored):', err);
  }
  await AsyncStorage.removeItem(STORAGE_KEY);
  client = null;
  clientStarted = false;
  startPromise = null;
};

export const ensureMatrixClientReady = async () => {
  const matrixClient = getMatrixClient();
  if (clientStarted) {
    return matrixClient;
  }

  if (!startPromise) {
    startPromise = new Promise<void>((resolve, reject) => {
      const handleSync = (state: string) => {
        if (state === 'PREPARED' || state === 'SYNCING') {
          matrixClient.removeListener('sync', handleSync);
          clientStarted = true;
          resolve();
        } else if (state === 'ERROR') {
          matrixClient.removeListener('sync', handleSync);
          startPromise = null;
          reject(new Error('Matrix sync failed'));
        }
      };
      matrixClient.on('sync', handleSync);
      matrixClient.startClient({ initialSyncLimit: 20 });
    });
  }

  await startPromise;
  return matrixClient;
};

export const roomAliasForPhone = (phone: string) =>
  `#sms_${sanitizePhone(phone)}:${homeserverHost()}`;

export const resolveRoomIdForPhone = async (phone: string) => {
  const matrixClient = await ensureMatrixClientReady();
  const alias = roomAliasForPhone(phone);
  const { room_id: roomId } = await matrixClient.getRoomIdForAlias(alias);
  const room = matrixClient.getRoom(roomId) ?? null;
  return { roomId, alias, client: matrixClient, room };
};

export const getRoomTimeline = async (phone: string, limit = 20) => {
  const { roomId, client: matrixClient, room } = await resolveRoomIdForPhone(phone);
  if (!room) {
    return { roomId, events: [] as MatrixEvent[], hasMore: false };
  }

  const events = filterMessageEvents(room.timeline.slice(-limit));
  const hasMore = Boolean(room.oldState?.paginationToken);
  return { roomId, events, hasMore };
};

export const loadOlderTimeline = async (roomId: string, limit = 20) => {
  const matrixClient = await ensureMatrixClientReady();
  const room = matrixClient.getRoom(roomId);
  if (!room) {
    return { events: [] as MatrixEvent[], hasMore: false };
  }

  const existingIds = new Set(room.timeline.map((event) => event.getId()));
  await matrixClient.scrollback(room, limit);
  const updatedTimeline = filterMessageEvents(room.timeline);
  const newEvents = updatedTimeline.filter((event) => !existingIds.has(event.getId()));
  const hasMore = Boolean(room.oldState?.paginationToken);
  return { events: newEvents, hasMore };
};
