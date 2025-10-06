#!/usr/bin/env node
require('dotenv').config();
const http = require('http');
const url = require('url');
const { turnOnByEnv, turnOffByEnv, getStatusByEnv } = require('./lib/tapo');

const PORT = process.env.PORT ? Number(process.env.PORT) : 3001;

function makeResponse(id, result, error) {
  const base = { jsonrpc: '2.0', id: id ?? null };
  if (error) return { ...base, error: { code: error.code || -32000, message: error.message || String(error) } };
  return { ...base, result };
}

function isObject(v) { return v && typeof v === 'object' && !Array.isArray(v); }

// Minimal MCP tools registry
const TOOLS = [
  {
    name: 'tapo_on',
    description: 'Turn ON the configured TP-Link Tapo plug',
    inputSchema: { type: 'object', properties: {}, required: [] },
    run: async () => { await turnOnByEnv(); return { content: [{ type: 'text', text: 'OK: turned ON' }], isError: false }; },
  },
  {
    name: 'tapo_off',
    description: 'Turn OFF the configured TP-Link Tapo plug',
    inputSchema: { type: 'object', properties: {}, required: [] },
    run: async () => { await turnOffByEnv(); return { content: [{ type: 'text', text: 'OK: turned OFF' }], isError: false }; },
  },
  {
    name: 'tapo_status',
    description: 'Get ON/OFF status of the configured TP-Link Tapo plug',
    inputSchema: { type: 'object', properties: {}, required: [] },
    run: async () => { const { isOn } = await getStatusByEnv(); return { content: [{ type: 'text', text: JSON.stringify({ ok: true, isOn }) }], isError: false }; },
  },
];

function listToolsResult() {
  return {
    tools: TOOLS.map(t => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })),
  };
}

async function callToolResult(params) {
  const { name, arguments: args } = params || {};
  const tool = TOOLS.find(t => t.name === name);
  if (!tool) {
    return { toolResult: { content: [{ type: 'text', text: `Tool not found: ${name}` }], isError: true } };
  }
  const result = await tool.run(args || {});
  return { toolResult: result };
}

async function handleRequest(msg) {
  if (!isObject(msg) || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return makeResponse(msg && msg.id, null, { code: -32600, message: 'Invalid Request' });
  }

  try {
    switch (msg.method) {
      // MCP handshake
      case 'initialize':
        return makeResponse(msg.id, {
          protocolVersion: '2024-11-05',
          serverInfo: { name: 'tapo_mcp_agent', version: '0.1.0' },
          capabilities: { tools: {} },
        });
      case 'tools/list':
        return makeResponse(msg.id, listToolsResult());
      case 'tools/call':
        return makeResponse(msg.id, await callToolResult(msg.params || {}));

      // Legacy direct methods (useful for manual testing via wscat)
      case 'tapo_on':
        await turnOnByEnv();
        return makeResponse(msg.id, { ok: true });
      case 'tapo_off':
        await turnOffByEnv();
        return makeResponse(msg.id, { ok: true });
      case 'tapo_status': {
        const { isOn } = await getStatusByEnv();
        return makeResponse(msg.id, { ok: true, isOn });
      }
      case 'ping':
        return makeResponse(msg.id, { pong: true });
      default:
        return makeResponse(msg.id, null, { code: -32601, message: 'Method not found' });
    }
  } catch (err) {
    const message = err && err.message ? err.message : String(err);
    return makeResponse(msg.id, null, { code: -32001, message });
  }
}

// SSE clients storage
const clients = new Set();

function writeSSE(res, data) {
  res.write(`data: ${data}\n\n`);
}

function sendToAll(result) {
  const payload = typeof result === 'string' ? result : JSON.stringify(result);
  for (const res of clients) {
    try { writeSSE(res, payload); } catch {}
  }
}

function sendCORS(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

const server = http.createServer(async (req, res) => {
  const parsed = url.parse(req.url, true);
  if (req.method === 'OPTIONS') {
    sendCORS(res);
    res.writeHead(204); res.end();
    return;
  }

  if (req.method === 'GET' && parsed.pathname === '/sse') {
    sendCORS(res);
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  if (req.method === 'POST' && parsed.pathname === '/rpc') {
    sendCORS(res);
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > 1e6) req.destroy(); });
    req.on('end', async () => {
      let payload;
      try { payload = JSON.parse(body || '{}'); } catch (e) {
        const err = makeResponse(null, null, { code: -32700, message: 'Parse error' });
        // Do NOT broadcast this error over SSE (it has null id and breaks strict clients)
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(err));
      }

      if (Array.isArray(payload)) {
        const handled = await Promise.all(payload.map(async (item) => {
          const hasId = item && (typeof item.id === 'string' || typeof item.id === 'number');
          if (!hasId) {
            // Notification: execute side-effect but do not return a response
            try { await handleRequest(item); } catch {}
            return null;
          }
          return handleRequest(item);
        }));
        const results = handled.filter(r => r && r.id !== null && r.id !== undefined);
        if (results.length > 0) {
          sendToAll(results);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify(results));
        }
        // Pure notifications batch
        res.writeHead(204); return res.end();
      } else {
        const hasId = payload && (typeof payload.id === 'string' || typeof payload.id === 'number');
        if (!hasId) {
          // Notification: perform side-effect, no response
          try { await handleRequest(payload); } catch {}
          res.writeHead(204); return res.end();
        }
        const result = await handleRequest(payload);
        if (result && result.id !== null && result.id !== undefined) sendToAll(result);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(result));
      }
    });
    return;
  }

  // not found
  sendCORS(res);
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[tapo_mcp_agent] SSE MCP server listening on http://localhost:${PORT} (SSE: /sse, RPC: /rpc)`);
});
