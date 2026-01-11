const fs = require('fs');

class DevicePolicyStore {
  constructor ({ filePath, logger }) {
    this.filePath = filePath;
    this.logger = logger;
    this.policy = { users: {} };
    this._load();
  }

  _load () {
    if (!fs.existsSync(this.filePath)) {
      throw new Error(`Device policy file not found at ${this.filePath}`);
    }

    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      this.policy = JSON.parse(raw);
    } catch (error) {
      this.logger.error({ err: error }, 'Failed to parse device policy file');
      throw error;
    }
  }

  reload () {
    this._load();
  }

  isDeviceAllowed (userId, deviceId) {
    const userPolicy = this.policy.users?.[userId];
    if (!userPolicy) {
      return false;
    }

    if (userPolicy.allowAllDevices) {
      return true;
    }

    if (!deviceId) {
      return false;
    }

    return (userPolicy.devices || []).includes(deviceId);
  }

  listUsers () {
    return Object.keys(this.policy.users || {});
  }
}

module.exports = DevicePolicyStore;
