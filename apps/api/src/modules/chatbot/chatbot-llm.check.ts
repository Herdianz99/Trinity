// Pruebas unitarias del adaptador OpenRouter / Gemini para el chatbot.
// Ejecutar: node apps/api/src/modules/chatbot/chatbot-llm.check.ts
import assert from 'node:assert/strict';
import { chatbotCostUsd, chatbotProviderFor, chatbotRequiredEnvVar } from './chatbot-pricing.ts';
import { parseOpenAiChatResponse, toOpenAiMessages, toOpenAiTools } from './chatbot-llm.ts';

// 1. Deteccion de proveedor y variable de entorno
assert.equal(chatbotProviderFor('anthropic/claude-haiku-5.5'), 'openrouter');
assert.equal(chatbotRequiredEnvVar('anthropic/claude-haiku-5.5'), 'OPENROUTER_API_KEY');
assert.equal(chatbotProviderFor('google/gemini-3.5-flash-lite'), 'openrouter');
assert.equal(chatbotRequiredEnvVar('google/gemini-3.5-flash-lite'), 'OPENROUTER_API_KEY');
assert.equal(chatbotProviderFor('google/gemini-3.8-flash'), 'openrouter');
assert.equal(chatbotProviderFor('gemini-2.5-flash-lite'), 'gemini');
assert.equal(chatbotRequiredEnvVar('gemini-2.5-flash-lite'), 'GEMINI_API_KEY');
assert.equal(chatbotProviderFor('claude-haiku-5-5'), 'anthropic');
assert.equal(chatbotRequiredEnvVar('claude-haiku-5-5'), 'ANTHROPIC_API_KEY');

// 2. Calculo de costo: usa provider_cost_usd de OpenRouter si viene, si no calcula por tabla
assert.equal(
  chatbotCostUsd('google/gemini-3.5-flash-lite', { input_tokens: 1000, output_tokens: 200, provider_cost_usd: 0.00123 }),
  0.00123,
);
const calc = chatbotCostUsd('google/gemini-2.5-flash-lite', { input_tokens: 1_000_000, output_tokens: 1_000_000 });
assert.equal(Number(calc.toFixed(4)), 0.5);

// 3. Conversion de herramientas Anthropic -> OpenAI
const oaiTools = toOpenAiTools([
  {
    name: 'buscar_productos',
    description: 'Busca productos',
    input_schema: { type: 'object', properties: { consulta: { type: 'string' } }, required: ['consulta'] },
  },
]);
assert.equal(oaiTools[0].type, 'function');
assert.equal(oaiTools[0].function.name, 'buscar_productos');
assert.deepEqual(oaiTools[0].function.parameters.required, ['consulta']);

// 4. Conversion de historial mixto (imagen + texto + tool_use + tool_result + respuesta final)
const msgs = toOpenAiMessages('Eres Clover', [
  {
    role: 'user',
    content: [
      { type: 'image', source: { type: 'url', url: 'https://cdn.example.com/a.jpg' } },
      { type: 'text', text: 'cuanto vale esto?' },
    ],
  },
  {
    role: 'assistant',
    content: [
      { type: 'thinking', thinking: 'internal thought', signature: 'sig' } as any,
      { type: 'tool_use', id: 'call_1', name: 'buscar_productos', input: { consulta: 'cemento' } },
    ],
  },
  {
    role: 'user',
    content: [
      { type: 'tool_result', tool_use_id: 'call_1', content: '{"productos":[{"codigo":"CON001","precio_bcv":10.5}]}' },
    ],
  },
  {
    role: 'assistant',
    content: [{ type: 'text', text: 'El cemento cuesta 10,50$ BCV.' }],
  },
]);
assert.equal(msgs.length, 5);
assert.equal(msgs[0].role, 'system');
assert.equal(msgs[1].role, 'user');
assert.ok(Array.isArray(msgs[1].content) && msgs[1].content[0].type === 'image_url');
assert.equal(msgs[2].role, 'assistant');
assert.equal(msgs[2].tool_calls?.[0].id, 'call_1');
assert.equal(msgs[2].tool_calls?.[0].function.name, 'buscar_productos');
assert.equal(msgs[3].role, 'tool');
assert.equal(msgs[3].tool_call_id, 'call_1');
assert.equal(msgs[4].role, 'assistant');
assert.equal(msgs[4].content, 'El cemento cuesta 10,50$ BCV.');

// 5. Parseo de respuesta con tool_calls incluso cuando Gemini reporta finish_reason="stop"
const toolRes = parseOpenAiChatResponse({
  choices: [{
    finish_reason: 'stop',
    message: {
      content: null,
      tool_calls: [{ id: 'tc_99', type: 'function', function: { name: 'buscar_productos', arguments: '{"consulta":"cabilla 3/8","cantidad":10}' } }],
    },
  }],
  usage: { prompt_tokens: 1500, completion_tokens: 40, prompt_tokens_details: { cached_tokens: 500 }, cost: 0.00042 },
});
assert.equal(toolRes.stopReason, 'tool_use');
assert.equal(toolRes.content.length, 1);
assert.equal(toolRes.content[0].type, 'tool_use');
assert.deepEqual((toolRes.content[0] as any).input, { consulta: 'cabilla 3/8', cantidad: 10 });
assert.equal(toolRes.usage.input_tokens, 1000);
assert.equal(toolRes.usage.cache_read_input_tokens, 500);
assert.equal(toolRes.usage.output_tokens, 40);
assert.equal(toolRes.usage.provider_cost_usd, 0.00042);

// 6. Parseo de respuesta final normal
const finalRes = parseOpenAiChatResponse({
  choices: [{ finish_reason: 'stop', message: { content: 'Tenemos cabilla 3/8 en 4,50$ BCV.' } }],
  usage: { prompt_tokens: 800, completion_tokens: 25 },
});
assert.equal(finalRes.stopReason, 'end_turn');
assert.equal((finalRes.content[0] as any).text, 'Tenemos cabilla 3/8 en 4,50$ BCV.');

console.log('chatbot-llm.check.ts: ALL PASSED');
