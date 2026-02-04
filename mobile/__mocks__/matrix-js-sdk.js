const createClient = () => {
  const listeners = {};

  return {
    startClient: jest.fn(),
    stopClient: jest.fn(),
    login: jest.fn().mockResolvedValue({
      access_token: 'token',
      user_id: '@user:server',
      device_id: 'device',
    }),
    logout: jest.fn().mockResolvedValue(undefined),
    getRoomIdForAlias: jest.fn().mockResolvedValue({ room_id: '!room:server' }),
    getRoom: jest.fn().mockReturnValue({ timeline: [] }),
    scrollback: jest.fn().mockResolvedValue({ chunk: [] }),
    sendTextMessage: jest.fn().mockResolvedValue(undefined),
    on: jest.fn((event, handler) => {
      listeners[event] = listeners[event] || [];
      listeners[event].push(handler);
    }),
    removeListener: jest.fn((event, handler) => {
      listeners[event] = (listeners[event] || []).filter((fn) => fn !== handler);
    }),
    getUserId: jest.fn(() => '@user:server'),
  };
};

module.exports = {
  createClient,
  default: { createClient },
};
