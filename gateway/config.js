const Joi = require('joi');
require('dotenv').config();

const schema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().port().default(9000),
  MODEM_PORT: Joi.string().default('/dev/ttyUSB0'),
  MATRIX_HOMESERVER_URL: Joi.string().uri({ scheme: [/https?/] }).required(),
  MATRIX_AS_TOKEN: Joi.string().min(8).required(),
  MATRIX_BOT_ID: Joi.string().pattern(/^@.+:.+$/).required(),
  MATRIX_HS_TOKEN: Joi.string().optional(),
  GSM_ADAPTER: Joi.string().valid('twilio', 'local').default('twilio'),
  TWILIO_ACCOUNT_SID: Joi.string().alphanum().length(34).optional(),
  TWILIO_AUTH_TOKEN: Joi.string().min(8).optional(),
  TWILIO_FROM: Joi.string().optional(),
  PHONE_MAP_PATH: Joi.string().default('./phone_map.enc'),
  MAP_PASSPHRASE: Joi.string().min(12).required(),
  DEVICE_POLICY_PATH: Joi.string().default('./device_policy.json'),
  PUBLIC_BASE_URL: Joi.string().uri({ scheme: [/https?/] }).required(),
  LOG_LEVEL: Joi.string().default('info'),
  API_SHARED_SECRET: Joi.string().min(16).required()
}).unknown();

const { value, error } = schema.prefs({ abortEarly: false }).validate(process.env);

if (error) {
  throw new Error(`Invalid configuration: ${error.message}`);
}

const requiresTwilio = value.GSM_ADAPTER === 'twilio';
if (requiresTwilio) {
  ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_FROM'].forEach((key) => {
    if (!value[key]) {
      throw new Error(`Missing required Twilio configuration: ${key}`);
    }
  });
}

module.exports = {
  env: value.NODE_ENV,
  port: value.PORT,
  homeserverUrl: value.MATRIX_HOMESERVER_URL,
  asToken: value.MATRIX_AS_TOKEN,
  botId: value.MATRIX_BOT_ID,
  hsToken: value.MATRIX_HS_TOKEN,
  gsmAdapter: value.GSM_ADAPTER,
  twilioAccountSid: value.TWILIO_ACCOUNT_SID,
  twilioAuthToken: value.TWILIO_AUTH_TOKEN,
  twilioFrom: value.TWILIO_FROM,
  phoneMapPath: value.PHONE_MAP_PATH,
  mapPassphrase: value.MAP_PASSPHRASE,
  devicePolicyPath: value.DEVICE_POLICY_PATH,
  publicBaseUrl: value.PUBLIC_BASE_URL,
  logLevel: value.LOG_LEVEL,
  modemPort: value.MODEM_PORT,
  apiSharedSecret: value.API_SHARED_SECRET
};
