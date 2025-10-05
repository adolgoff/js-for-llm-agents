require('dotenv').config();
const OpenAI = require('openai');

const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey) {
  console.error('Missing OPENAI_API_KEY in .env');
  process.exit(1);
}

const client = new OpenAI({ apiKey });

const DEFAULT_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

async function askLLM(input, systemPrompt, options = {}) {
  const model = options.model || DEFAULT_MODEL;
  const temperature = options.temperature ?? 0;

  const resp = await client.chat.completions.create({
    model,
    temperature,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: input }
    ]
  });
  const text = resp.choices?.[0]?.message?.content?.trim() || '';
  return text;
}

module.exports = { askLLM, DEFAULT_MODEL };
