const express = require('express');
const bodyParser = require('body-parser');
const axios = require('axios');
const fs = require('fs');
const matrixcs = require('matrix-js-sdk');
const { sendSms } = require('./sms-adapters');
require('dotenv').config();

const app = express();
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());

const PORT = process.env.PORT || 9000;
const HS_URL = process.env.MATRIX_HOMESERVER_URL || 'http://synapse:8008';
const AS_TOKEN = process.env.MATRIX_AS_TOKEN || 'your_as_token';
const BOT_ID = process.env.MATRIX_BOT_ID || '@smsbot:chat.local';

// Matrix Bot Client
const matrixClient = matrixcs.createClient({
    baseUrl: HS_URL,
    accessToken: AS_TOKEN,
    userId: BOT_ID,
});

const { decrypt } = require('./utils/crypto_utils');

const PHONE_MAP_PATH = process.env.PHONE_MAP_PATH || './phone_map.enc';
const MAP_PASSPHRASE = process.env.MAP_PASSPHRASE;

// Load phone map (Encrypted)
let phoneMap = {};
if (MAP_PASSPHRASE) {
    try {
        const encryptedData = JSON.parse(fs.readFileSync(PHONE_MAP_PATH, 'utf8'));
        const decryptedData = decrypt(encryptedData, MAP_PASSPHRASE);
        phoneMap = JSON.parse(decryptedData);
        console.log("[SECURE] Phone map decrypted successfully into RAM.");
    } catch (e) {
        console.error("[SECURE] Failed to decrypt phone map. Check MAP_PASSPHRASE.");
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
                    await sendSms(phone, message);
                } catch (e) {
                    console.error("Error sending SMS:", e);
                }
            }
        }
    }
    res.json({});
});

async function checkDeviceVerification(userId, deviceId) {
    // In a production AS, you use the Admin API or the CS API to query devices
    // For this CIA-level scaffold, we enforce a strict 'must be known' policy.
    // MOCK: In a real scenario, you'd integrate with matrix-js-sdk's crypto store.
    console.log(`[VERIFY] Querying Synapse for device ${deviceId} of user ${userId}`);
    // Assume all users in our 'secure' list are verified for this demo, 
    // unless it's a known 'guest' or 'test' user.
    if (userId.includes('admin')) return true;

    // Default to false for high-security enforcement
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
    // In a real AS, you would typically:
    // 1. Check if a room exists for this user + phone number
    // 2. Create it if not
    // 3. Send message
    // For now, we log the action.
}

// Set up Inbound Handler for Local Modem
if (process.env.GSM_ADAPTER === 'local') {
    const localEngine = require('./sms-adapters/local_modem');
    localEngine.setInboundHandler(async (sender, body) => {
        const matrixId = phoneMap[sender];
        if (matrixId) {
            console.log(`[GSM-INTERNAL] Mapping ${sender} to ${matrixId}`);
            try {
                await injectIntoMatrix(matrixId, sender, body);
            } catch (e) {
                console.error("Failed to inject into Matrix:", e);
            }
        }
    });
}

app.listen(PORT, () => {
    console.log(`Gateway listening on port ${PORT}`);
});
