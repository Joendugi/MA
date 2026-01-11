const twilio = require('twilio');

function createTwilioAdapter ({ config, logger }) {
  const client = twilio(
    config.twilioAccountSid,
    config.twilioAuthToken
  );

  return {
    async sendSms (to, body) {
      try {
        const message = await client.messages.create({
          body,
          from: config.twilioFrom,
          to
        });
        logger.info({ sid: message.sid, to }, 'SMS sent via Twilio');
        return message;
      } catch (error) {
        logger.error({ err: error, to }, 'Failed to send SMS via Twilio');
        throw error;
      }
    },
    setInboundHandler () {
      // Twilio inbound messages arrive via webhook; nothing to register here.
    }
  };
}

module.exports = createTwilioAdapter;
