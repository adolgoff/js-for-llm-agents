#!/usr/bin/env node
require('dotenv').config();
const { spawn } = require('child_process');
const { askLLM } = require('./lib/openai');
const { createShell } = require('./lib/shell');

const SYSTEM_PROMPT = `You are a simple chat buddy. Be nice and friendly. But when user is asking you to turn on or off something, respond with pure valid JSON.
If the user is asking turning anything ON (e.g., "turn on", "power on", "switch on", "enable"), respond with: {"execute":"on"}.
If the input means turning the plug OFF (e.g., "turn off", "power off", "switch off", "disable"), respond with: {"execute":"off"}.
In all other cases, reply with normal conversational text.`;

function runTapo(cmd) {
  return new Promise((resolve, reject) => {
    console.log(`[tapo] executing: ${cmd}`);
    const child = spawn(process.execPath, ['tapo.js', cmd], { stdio: 'inherit' });
    child.on('exit', (code) => {
      if (code === 0) resolve(); else reject(new Error(`tapo.js exited with code ${code}`));
    });
    child.on('error', reject);
  });
}

async function handleLine(line) {
  const trimmed = String(line || '').trim();
  if (!trimmed) return;

  const reply = await askLLM(trimmed, SYSTEM_PROMPT, { temperature: 0 });

  // Try to parse as command JSON first
  let parsed;
  try { parsed = JSON.parse(reply); } catch {}

  if (parsed && typeof parsed === 'object' && parsed.execute && ['on', 'off'].includes(parsed.execute)) {
    await runTapo(parsed.execute);
  } else {
    console.log(`assistant> ${reply}`);
  }
}

function start() {
  console.log('Console chat ready. Type your message. Ctrl+C to exit.');
  const shell = createShell({ prompt: 'you> ', onLine: handleLine, onExit: null });
  shell.start();
}

module.exports = { start };
