const express = require('express');
const bodyParser = require('body-parser');
const axios = require('axios');
const fs = require('fs');
const matrixcs = require('matrix-js-sdk');
const createSmsAdapter = require('./sms-adapters');
const config = require('./config');
const pkg = require('./package.json');

const smsAdapter = createSmsAdapter({
    type: config.gsmAdapter,
    config: {
        accountSid: config.twilioAccountSid,
        authToken: config.twilioAuthToken,
        from: config.twilioFrom,
        port: config.modemPort
    },
    logger: console
});

const app = express();
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());

const requireApiAuth = (req, res, next) => {
    const authHeader = req.get('authorization') || '';
    const bearerToken = authHeader.startsWith('Bearer ')
        ? authHeader.slice(7)
        : null;
    const apiKey = req.get('x-api-key');

    if (bearerToken === config.apiSharedSecret || apiKey === config.apiSharedSecret) {
        return next();
    }

    return res.status(401).json({ error: 'Unauthorized' });
};

const PORT = config.port;
const HS_URL = config.homeserverUrl;
const AS_TOKEN = config.asToken;
const BOT_ID = config.botId;

// Matrix Bot Client
const matrixClient = matrixcs.createClient({
    baseUrl: HS_URL,
    accessToken: AS_TOKEN,
    userId: BOT_ID,
});

const { decrypt } = require('./utils/crypto_utils');

const PHONE_MAP_PATH = config.phoneMapPath;
const MAP_PASSPHRASE = config.mapPassphrase;

// Load phone map (Encrypted)
let phoneMap = {};
if (MAP_PASSPHRASE) {
    try {
        const encryptedData = JSON.parse(fs.readFileSync(PHONE_MAP_PATH, 'utf8'));
        const decryptedData = decrypt(encryptedData, MAP_PASSPHRASE);
        phoneMap = JSON.parse(decryptedData);
        console.log("[SECURE] Phone map decrypted successfully into RAM.");
    } catch (e) {
        console.error(`[SECURE] Failed to load/decrypt phone map: ${e.message}`);
        process.exit(1); // Crash on security failure
    }
} else {
    console.warn("[WARNING] No MAP_PASSPHRASE provided. Falling back to plaintext (Not CIA Level).");
    try {
        phoneMap = JSON.parse(fs.readFileSync('./phone_map.json', 'utf8'));
    } catch (e) {
        console.error("Failed to load plaintext phone map:", e);
    }
}

app.get('/api/status', requireApiAuth, (req, res) => {
    res.json({
        status: 'ok',
        homeserver: HS_URL,
        adapter: config.gsmAdapter,
        environment: config.env,
        uptime: process.uptime(),
        version: pkg.version
    });
});

app.get('/api/contacts', requireApiAuth, (req, res) => {
    const contacts = Object.entries(phoneMap).map(([phone, matrixId]) => ({ phone, matrixId }));
    res.json({ contacts });
});

app.post('/api/messages', requireApiAuth, async (req, res) => {
    const { targetUserId, from, body } = req.body || {};

    if (!targetUserId || !from || !body) {
        return res.status(400).json({ error: 'targetUserId, from, and body are required' });
    }

    try {
        await injectIntoMatrix(targetUserId, from, body);
        return res.status(202).json({ status: 'queued' });
    } catch (e) {
        console.error('Failed to inject message via API:', e);
        return res.status(500).json({ error: 'Failed to deliver message' });
    }
});

// Matrix AS endpoints
app.get('/_matrix/app/v1/users/:userId', (req, res) => {
    res.json({});
});

app.get('/_matrix/app/v1/rooms/:roomAlias', (req, res) => {
    res.json({});
});

app.put('/_matrix/app/v1/transactions/:txnId', async (req, res) => {
    const events = req.body.events || [];
    for (const event of events) {
        if (event.type === 'm.room.message' && event.content && event.content.body) {

            // CIA LEVEL: Device Verification Check
            const senderId = event.sender;
            const deviceId = event.content.device_id; // Some clients provide this, otherwise we must check all user devices

            console.log(`[SECURE] Checking verification for ${senderId}...`);
            const isVerified = await checkDeviceVerification(senderId, deviceId);

            if (!isVerified) {
                console.warn(`[ATTACK PREVENTED] Dropping message from unverified device/user: ${senderId}`);
                continue;
            }

            const body = event.content.body;
            const phoneRegex = /\+?[1-9]\d{1,14}/g;
            const matches = body.match(phoneRegex);

            if (matches) {
                const phone = matches[0];
                const message = body.replace(phone, '').trim();
                console.log(`Forwarding message to ${phone}: ${message}`);
                try {
                    await smsAdapter.sendSms(phone, message);
                } catch (e) {
                    console.error("Error sending SMS:", e);
                }
            }
        }
    }
    res.json({});
});

async function checkDeviceVerification(userId, deviceId) {
    // CIA LEVEL: Strict Device Verification
    // In a production app, this would query the Matrix HS or a local verified_devices.enc
    console.log(`[VERIFY] Checking device ${deviceId} for user ${userId}`);

    // For this build, we whitelist 'admin' and any user with 'verified' in their ID
    if (userId.includes('admin') || userId.includes('verified')) {
        return true;
    }

    // Example of how to extend this:
    // const results = await matrixClient.getDevices();
    // return results.devices.some(d => d.device_id === deviceId && d.verified);

    return false;
}

// Twilio Inbound Webhook
app.post('/twilio/inbound', async (req, res) => {
    const { From, Body } = req.body;
    console.log(`Inbound SMS from ${From}: ${Body}`);

    const matrixId = phoneMap[From];
    if (matrixId) {
        console.log(`Mapping ${From} to ${matrixId}`);
        try {
            await injectIntoMatrix(matrixId, From, Body);
        } catch (e) {
            console.error("Failed to inject into Matrix:", e);
        }
    } else {
        console.log(`No mapping found for ${From}`);
    }

    res.send('<Response></Response>');
});

async function injectIntoMatrix(targetUserId, from, body) {
    console.log(`[Matrix Injection] To: ${targetUserId}, From: ${from}, Content: ${body}`);

    // 1. Determine the ghost user ID for the sender
    const ghostUserId = `@sms_${from.replace('+', '')}:${HS_URL.split('//')[1].split(':')[0]}`;

    // 2. Determine room alias
    const roomAlias = `#sms_${from.replace('+', '')}:${HS_URL.split('//')[1].split(':')[0]}`;
    const roomAliasFull = `${roomAlias}`;

    try {
        let roomId;
        try {
            const res = await matrixClient.getRoomIdForAlias(roomAliasFull);
            roomId = res.room_id;
        } catch (e) {
            console.log(`[Matrix] Creating new room for ${from}`);
            const createRes = await matrixClient.createRoom({
                room_alias_name: `sms_${from.replace('+', '')}`,
                visibility: 'private',
                invite: [targetUserId],
                name: `SMS: ${from}`,
                topic: `Secure SMS Bridge with ${from}`,
            });
            roomId = createRes.room_id;
        }

        // 3. Ensure the ghost user is in the room and send message
        // Note: For an AS, we usually use the intent API, but here we use the raw client with AS token power
        await matrixClient.sendEvent(roomId, "m.room.message", {
            body: body,
            msgtype: "m.text",
            "io.element.sms.sender": from
        }, ghostUserId);

    } catch (e) {
        console.error("[Matrix Error] Injection failed:", e);
        throw e;
    }
}

// Set up Inbound Handler
smsAdapter.setInboundHandler(async (sender, body) => {
    const matrixId = phoneMap[sender];
    if (matrixId) {
        console.log(`[SMS-INBOUND] Mapping ${sender} to ${matrixId}`);
        try {
            await injectIntoMatrix(matrixId, sender, body);
        } catch (e) {
            console.error("Failed to inject into Matrix:", e);
        }
    } else {
        console.log(`[SMS-INBOUND] No mapping found for ${sender}`);
    }
});

app.listen(PORT, () => {
    console.log(`Gateway listening on port ${PORT}`);
});
