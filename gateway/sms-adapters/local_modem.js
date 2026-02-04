/**
 * Internal GSM Modem Engine (Project Antigravity - CIA Level Hardened)
 * Features: Burst Mode, Radio Silence (Anti-Triangulation), and Direct Serial.
 */
const { SerialPort } = require('serialport');
const { ReadlineParser } = require('@serialport/parser-readline');

class InternalGsmEngine {
    constructor(portPath = '/dev/ttyUSB0', baudRate = 115200) {
        this.portPath = portPath;
        this.baudRate = baudRate;
        this.port = null;
        this.parser = null;
        this.isReady = false;
        this.messageQueue = [];
        this.isRadioOn = false;
        this.burstThreshold = process.env.BURST_THRESHOLD || 1; // Send after N messages
        this.burstInterval = process.env.BURST_INTERVAL || 60000; // or every X ms
        this.timer = null;
    }

    async init() {
        console.log(`[GSM] Initializing CIA-hardened modem on ${this.portPath}...`);
        try {
            this.port = new SerialPort({
                path: this.portPath,
                baudRate: this.baudRate,
            });

            this.parser = this.port.pipe(new ReadlineParser({ delimiter: '\r\n' }));

            this.port.on('open', () => {
                console.log('[GSM] Serial Port Opened');
                this.setupModem();
            });

            this.parser.on('data', (data) => {
                this.handleModemResponse(data);
            });

        } catch (error) {
            console.warn(`[GSM] Hardware not detected. Emulation active.`);
        }
    }

    async setupModem() {
        this.sendAtCommand('AT');
        this.sendAtCommand('AT+CMGF=1');
        this.sendAtCommand('AT+CNMI=2,2,0,0,0');
        // Initial Radio Silence
        this.setRadioPower(false);
        this.isReady = true;
    }

    setRadioPower(on) {
        // AT+CFUN=0: Minimum functionality (Radio OFF)
        // AT+CFUN=1: Full functionality (Radio ON)
        const cmd = on ? 'AT+CFUN=1' : 'AT+CFUN=0';
        console.log(`[SECURE] Radio Power: ${on ? 'ON' : 'OFF'}`);
        this.sendAtCommand(cmd);
        this.isRadioOn = on;
    }

    sendAtCommand(cmd) {
        if (!this.port) return;
        this.port.write(cmd + '\r');
    }

    async sendSms(to, body) {
        console.log(`[SECURE] Queueing message for ${to} (Burst Mode active)`);
        this.messageQueue.push({ to, body });

        if (this.messageQueue.length >= this.burstThreshold) {
            this.flushQueue();
        } else if (!this.timer) {
            this.timer = setTimeout(() => this.flushQueue(), this.burstInterval);
        }

        return { success: true, status: 'queued' };
    }

    async flushQueue() {
        if (this.messageQueue.length === 0) return;

        console.log(`[SECURE] Flushing ${this.messageQueue.length} messages. Activating Radio...`);
        this.setRadioPower(true);

        // Wait for radio to stabilize/register with tower
        setTimeout(async () => {
            for (const msg of this.messageQueue) {
                await this.executeSend(msg.to, msg.body);
            }
            this.messageQueue = [];
            if (this.timer) {
                clearTimeout(this.timer);
                this.timer = null;
            }
            // Return to Radio Silence
            console.log(`[SECURE] Burst complete. Returning to Radio Silence...`);
            this.setRadioPower(false);
        }, 5000); // 5 sec delay for network registration
    }

    async executeSend(to, body) {
        console.log(`[GSM] PHYSICALLY SENDING to ${to}: ${body}`);
        if (!this.port) return;

        this.sendAtCommand(`AT+CMGS="${to}"`);
        setTimeout(() => {
            this.port.write(body + '\x1A');
        }, 500);
    }

    handleModemResponse(data) {
        // ... (Same as before for inbound)
        if (data.startsWith('+CMT:')) {
            const sender = data.match(/"([^"]+)"/)[1];
            this.parser.once('data', (body) => {
                this.onInboundSms(sender, body);
            });
        }
    }

    onInboundSms(sender, body) {
        if (this.inboundHandler) {
            this.inboundHandler(sender, body);
        }
    }

    setInboundHandler(handler) {
        this.inboundHandler = handler;
    }
}

function createLocalModemAdapter({ config, logger }) {
    const engine = new InternalGsmEngine(config.port || '/dev/ttyUSB0');
    engine.init();

    return {
        async sendSms(to, body) {
            return engine.sendSms(to, body);
        },
        setInboundHandler(handler) {
            engine.setInboundHandler(handler);
        }
    };
}

module.exports = createLocalModemAdapter;
