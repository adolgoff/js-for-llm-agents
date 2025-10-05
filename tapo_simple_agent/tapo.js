#!/usr/bin/env node

require('dotenv').config();
const { turnOnByEnv, turnOffByEnv, getStatusByEnv } = require('./lib/tapo');

async function main() {
  const [,, cmd] = process.argv;

  if (!cmd || !['on', 'off', 'status'].includes(cmd)) {
    console.log('Usage: node tapo.js <on|off|status>');
    process.exit(1);
  }

  try {
    if (cmd === 'on') {
      await turnOnByEnv();
      console.log('Device turned ON');
    } else if (cmd === 'off') {
      await turnOffByEnv();
      console.log('Device turned OFF');
    } else if (cmd === 'status') {
      const { isOn } = await getStatusByEnv();
      console.log(`Status: ${isOn ? 'ON' : 'OFF'}`);
    }
  } catch (err) {
    console.error('Error:', err && err.message ? err.message : err);
    process.exit(1);
  }
}

main();
