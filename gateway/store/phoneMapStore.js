const fs = require('fs');
const path = require('path');
const { encrypt, decrypt } = require('../utils/crypto_utils');

class PhoneMapStore {
  constructor ({ filePath, passphrase, logger }) {
    this.filePath = filePath;
    this.passphrase = passphrase;
    this.logger = logger;
    this.data = {};
    this._ensureDirectory();
    this._load();
  }

  _ensureDirectory () {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  _load () {
    if (!fs.existsSync(this.filePath)) {
      this.logger.info({ file: this.filePath }, 'Phone map file missing, creating new encrypted store');
      this._persist();
      return;
    }

    try {
      const encryptedObj = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      const decrypted = decrypt(encryptedObj, this.passphrase);
      this.data = JSON.parse(decrypted);
    } catch (error) {
      this.logger.error({ err: error }, 'Failed to load phone map');
      throw error;
    }
  }

  _persist () {
    const serialized = JSON.stringify(this.data);
    const encrypted = encrypt(serialized, this.passphrase);
    fs.writeFileSync(this.filePath, JSON.stringify(encrypted), { mode: 0o600 });
  }

  _normalizePhone (phoneNumber) {
    if (!phoneNumber) return null;
    return phoneNumber.replace(/[^+\d]/g, '');
  }

  getByPhone (phoneNumber) {
    const normalized = this._normalizePhone(phoneNumber);
    if (!normalized) return undefined;
    const record = this.data[normalized];
    if (!record) return undefined;
    return { phoneNumber: normalized, ...record };
  }

  getByRoom (roomId) {
    return Object.entries(this.data)
      .map(([phoneNumber, payload]) => ({ phoneNumber, ...payload }))
      .find((entry) => entry.roomId === roomId);
  }

  setMapping (phoneNumber, payload) {
    const normalized = this._normalizePhone(phoneNumber);
    if (!normalized) {
      throw new Error('Cannot persist mapping without phone number');
    }

    const existing = this.data[normalized] || {};
    this.data[normalized] = {
      ...existing,
      ...payload,
      updatedAt: new Date().toISOString()
    };
    this._persist();
    return this.data[normalized];
  }

  deleteMapping (phoneNumber) {
    const normalized = this._normalizePhone(phoneNumber);
    if (!normalized || !this.data[normalized]) return;
    delete this.data[normalized];
    this._persist();
  }

  list () {
    return Object.entries(this.data).map(([phoneNumber, payload]) => ({ phoneNumber, ...payload }));
  }
}

module.exports = PhoneMapStore;
