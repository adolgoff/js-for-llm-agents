#!/usr/bin/env node
require('dotenv').config();
const EventSource = require('eventsource');
const readline = require('readline');

const PORT = process.env.PORT ? Number(process.env.PORT) : 3001;
const BASE = process.env.MCP_BASE_URL || `http://localhost:${PORT}`;
const SSE_URL = `${BASE}/sse`;
const RPC_URL = `${BASE}/rpc`;

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

async function postJSON(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return res;
}

function startSSE() {
  const es = new EventSource(SSE_URL);
  es.onmessage = (evt) => {
    try {
      const data = String(evt.data || '').trim();
      if (!data) return;
      process.stdout.write(data + '\n');
    } catch (e) {
      // ignore parse errors, passthrough raw line
    }
  };
  es.onerror = () => {
    // EventSource will auto-reconnect; no-op
  };
}

function startSTDIO() {
  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let payload;
    try { payload = JSON.parse(trimmed); } catch (e) {
      const err = { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } };
      process.stdout.write(JSON.stringify(err) + '\n');
      return;
    }
    try {
      const res = await postJSON(RPC_URL, payload);
      const text = await res.text();
      // Also write immediate HTTP response to stdout to keep Claude waiting less
      const out = text && text.trim() ? text.trim() : '';
      if (out) process.stdout.write(out + '\n');
    } catch (e) {
      const err = { jsonrpc: '2.0', id: payload && payload.id ? payload.id : null, error: { code: -32003, message: 'Bridge network error' } };
      process.stdout.write(JSON.stringify(err) + '\n');
    }
  });
}

async function main() {
  if (typeof fetch !== 'function') {
    global.fetch = (await import('node-fetch')).default;
  }
  startSSE();
  startSTDIO();
}

main().catch(() => {});
