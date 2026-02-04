export interface StatusResponse {
  status: string;
  homeserver: string;
  adapter: string;
  environment: string;
  uptime: number;
  version: string;
}

export interface Contact {
  phone: string;
  matrixId: string;
}

export interface ContactsResponse {
  contacts: Contact[];
}

export interface SendMessagePayload {
  targetUserId: string;
  from: string;
  body: string;
}
