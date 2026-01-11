const crypto = require('crypto');
const fs = require('fs');

const ALGORITHM = 'aes-256-cbc';

function encrypt(text, passphrase) {
    const salt = crypto.randomBytes(16);
    const key = crypto.scryptSync(passphrase, salt, 32);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return {
        salt: salt.toString('hex'),
        iv: iv.toString('hex'),
        data: encrypted
    };
}

function decrypt(encryptedObj, passphrase) {
    const salt = Buffer.from(encryptedObj.salt, 'hex');
    const iv = Buffer.from(encryptedObj.iv, 'hex');
    const key = crypto.scryptSync(passphrase, salt, 32);
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    let decrypted = decipher.update(encryptedObj.data, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
}

// CLI usage
if (require.main === module) {
    const args = process.argv.slice(2);
    if (args.length < 3) {
        console.log("Usage: node encrypt_map.js <input.json> <output.enc> <passphrase>");
        process.exit(1);
    }

    const input = fs.readFileSync(args[0], 'utf8');
    const encrypted = encrypt(input, args[2]);
    fs.writeFileSync(args[1], JSON.stringify(encrypted));
    console.log(`Successfully encrypted ${args[0]} to ${args[1]}`);
}

module.exports = { encrypt, decrypt };
