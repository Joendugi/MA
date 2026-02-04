import Config from 'react-native-config';
import type {
  ContactsResponse,
  SendMessagePayload,
  StatusResponse,
} from './types';

const baseUrl = Config.GATEWAY_BASE_URL;
const sharedSecret = Config.API_SHARED_SECRET;

const ensureBaseUrl = () => {
  if (!baseUrl) {
    throw new Error('GATEWAY_BASE_URL is not configured. Check your .env file.');
  }
  return baseUrl.replace(/\/$/, '');
};

const defaultHeaders: HeadersInit = {
  'Content-Type': 'application/json',
};

const authHeaders: HeadersInit = sharedSecret
  ? { ...defaultHeaders, Authorization: `Bearer ${sharedSecret}` }
  : defaultHeaders;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${ensureBaseUrl()}${path}`;
  const response = await fetch(url, {
    ...init,
    headers: {
      ...authHeaders,
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed with status ${response.status}`);
  }

  if (response.status === 204) {
    return {} as T;
  }

  return (await response.json()) as T;
}

export const getStatus = () => request<StatusResponse>('/api/status');

export const getContacts = () => request<ContactsResponse>('/api/contacts');

export const sendMessage = (payload: SendMessagePayload) =>
  request('/api/messages', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
