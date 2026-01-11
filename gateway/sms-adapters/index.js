const createTwilioAdapter = require('./twilio');
const createLocalModemAdapter = require('./local_modem');

function createSmsAdapter ({ type, config, logger }) {
  if (type === 'twilio') {
    return createTwilioAdapter({ config, logger });
  }

  if (type === 'local') {
    return createLocalModemAdapter({ config, logger });
  }

  throw new Error(`Unsupported GSM adapter: ${type}`);
}

module.exports = createSmsAdapter;
