# Tapo Simple Agent — WarsawJS Demo

A tiny Node.js demo showing how JavaScript can act as a glue language between an LLM (OpenAI) and a real device (TP-Link Tapo smart plug).

This repo contains `tapo_simple_agent/`, a console-based prototype used for the WarsawJS talk “JS as a glue language for LLM Models”. It is not production-ready.

## What’s inside (`tapo_simple_agent/`)
- `index.js`: CLI entry to start a simple chat.
- `core.js`: minimal agent loop. Chats normally, but if you ask to turn power on/off, it emits structured JSON and calls `tapo.js`.
- `tapo.js`: device control CLI (on/off/status) wired to Tapo via `lib/tapo.js`.
- `lib/openai.js`: OpenAI client helper.
- `lib/tapo.js`: Tapo control using `tp-link-tapo-connect`.
- `lib/shell.js`: tiny readline wrapper.
- `.env.example`: required env vars.

## Requirements
- Node.js 20+
- pnpm (recommended) or npm
- A TP-Link Tapo smart plug and credentials
- OpenAI API key

## Setup
```bash
cd tapo_simple_agent
pnpm install
cp .env.example .env
# Fill TAPO_EMAIL, TAPO_PASSWORD, TAPO_PLUG_MAC, OPENAI_API_KEY
```

## Usage
- Control plug directly:
  ```bash
  pnpm tapo on     # turn ON
  pnpm tapo off    # turn OFF
  pnpm tapo status # read status
  ```
- Chat-driven control:
  ```bash
  pnpm chat
  # type natural language like: "turn on the lamp" or "switch it off"
  ```

## How it works (quick)
- `core.js` chats via OpenAI and uses a simple system prompt to coerce power commands into JSON: `{ "execute": "on|off" }`.
- When JSON appears, it spawns `tapo.js` with the right command.
- `tapo.js` reads credentials from `.env` and talks to the Tapo device through `tp-link-tapo-connect`.

## Environment variables
- `TAPO_EMAIL`, `TAPO_PASSWORD`, `TAPO_PLUG_MAC`
- `OPENAI_API_KEY`

## Notes
- Demo code; no retries, auth refresh, or safety checks beyond basics.
- Be careful: this controls a real device.

## License
ISC
