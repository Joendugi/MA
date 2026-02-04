const fs = require('fs');
const path = require('path');
const { encrypt, decrypt } = require('../utils/crypto_utils');

const PHONE_MAP_PATH = process.env.PHONE_MAP_PATH || './phone_map.enc';
const MAP_PASSPHRASE = process.env.MAP_PASSPHRASE;

function showHelp() {
    console.log(`
Secure Phone Map Manager (CIA Level)
Usage:
  node map_manager.js list              - List all mappings
  node map_manager.js add <phone> <id>  - Add or update a mapping
  node map_manager.js remove <phone>    - Remove a mapping
  node map_manager.js init <passphrase> - Create a new encrypted map
    `);
}

async function run() {
    const args = process.argv.slice(2);
    const command = args[0];

    if (!MAP_PASSPHRASE && command !== 'init') {
        console.error("Error: MAP_PASSPHRASE environment variable is required.");
        process.exit(1);
    }


    switch (command) {
        case 'list':
            phoneMap = loadMap();
            console.table(phoneMap);
            break;
        case 'add':
            phoneMap = loadMap();
            const [phone, matrixId] = args.slice(1);
            if (!phone || !matrixId) return showHelp();
            phoneMap[phone] = matrixId;
            saveMap(phoneMap, MAP_PASSPHRASE);
            console.log(`Added: ${phone} -> ${matrixId}`);
            break;
        case 'remove':
            phoneMap = loadMap();
            const toRemove = args[1];
            if (!toRemove) return showHelp();
            delete phoneMap[toRemove];
            saveMap(phoneMap, MAP_PASSPHRASE);
            console.log(`Removed: ${toRemove}`);
            break;
        case 'init':
            const pass = args[1];
            if (!pass) return showHelp();
            saveMap({}, pass);
            console.log(`Initialized new encrypted map at ${PHONE_MAP_PATH}`);
            break;
        default:
            showHelp();
    }
}

function loadMap() {
    if (fs.existsSync(PHONE_MAP_PATH)) {
        try {
            const encryptedData = JSON.parse(fs.readFileSync(PHONE_MAP_PATH, 'utf8'));
            const decryptedData = decrypt(encryptedData, MAP_PASSPHRASE);
            return JSON.parse(decryptedData);
        } catch (e) {
            console.error("Error: Failed to decrypt phone map. Check your passphrase.");
            process.exit(1);
        }
    }
    return {};
}

function saveMap(map, passphrase) {
    const encrypted = encrypt(JSON.stringify(map), passphrase);
    fs.writeFileSync(PHONE_MAP_PATH, JSON.stringify(encrypted));
}

run();
