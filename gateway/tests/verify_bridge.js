const createSmsAdapter = require('../sms-adapters');

async function testBridge() {
    console.log("--- Starting Bridge Verification ---");

    // 1. Test Local Modem Initialization
    const adapter = createSmsAdapter({
        type: 'local',
        config: { port: '/dev/ttyUSB99' }, // Virtual port
        logger: {
            info: console.log,
            warn: console.warn,
            error: console.error
        }
    });

    console.log("[TEST] Adapter created. Checking sendSms functionality...");

    // 2. Test sendSms (Queuing/Burst Mode)
    try {
        const result = await adapter.sendSms('+123456789', 'Hello from Verification Script');
        console.log("[TEST] sendSms result:", result);
    } catch (e) {
        console.error("[TEST] sendSms failed (expected if serialport fails):", e.message);
    }

    // 3. Test Inbound Handling
    adapter.setInboundHandler((sender, body) => {
        console.log(`[TEST] SUCCESS: Inbound handler triggered. From: ${sender}, Body: ${body}`);
    });

    console.log("[TEST] Bridge verification script finished setup.");
}

testBridge();
