// Precio por millon de tokens (USD) y proveedor de los modelos soportados por el bot.
// Permite alternar entre Gemini vía OpenRouter (OPENROUTER_API_KEY), Gemini directo
// (GEMINI_API_KEY) y Anthropic (ANTHROPIC_API_KEY) sin cambiar conversaciones existentes.

export type ChatbotProvider = 'openrouter' | 'gemini' | 'anthropic';

export interface ChatbotModelMeta {
  provider: ChatbotProvider;
  input: number;          // USD / 1M tokens de entrada
  output: number;         // USD / 1M tokens de salida
  cacheReadMult: number;  // multiplicador sobre input para tokens cacheados leidos
  cacheWriteMult: number; // multiplicador sobre input para escritura de cache
}

const PRICES: Record<string, ChatbotModelMeta> = {
  // OpenRouter (recomendado en Venezuela: saldo prepago sin bloqueo de tarjetas)
  'anthropic/claude-haiku-5.5':   { provider: 'openrouter', input: 0.10,  output: 0.50,  cacheReadMult: 0.10, cacheWriteMult: 1.25 },
  'anthropic/claude-sonnet-5.5':  { provider: 'openrouter', input: 2.00,  output: 10.0,  cacheReadMult: 0.10, cacheWriteMult: 1.25 },
  'google/gemini-3.5-flash-lite': { provider: 'openrouter', input: 0.30,  output: 2.50,  cacheReadMult: 0.25, cacheWriteMult: 1 },
  'google/gemini-3.8-flash':      { provider: 'openrouter', input: 0.825, output: 4.125, cacheReadMult: 0.25, cacheWriteMult: 1 },
  'google/gemini-3.1-flash-lite': { provider: 'openrouter', input: 0.25,  output: 1.50,  cacheReadMult: 0.25, cacheWriteMult: 1 },
  'google/gemini-2.5-flash-lite': { provider: 'openrouter', input: 0.10,  output: 0.40,  cacheReadMult: 0.25, cacheWriteMult: 1 },
  // Google Gemini API directa (OpenAI-compatible)
  'gemini-2.5-flash':             { provider: 'gemini',     input: 0.30,  output: 2.50,  cacheReadMult: 0.25, cacheWriteMult: 1 },
  'gemini-2.5-flash-lite':        { provider: 'gemini',     input: 0.10,  output: 0.40,  cacheReadMult: 0.25, cacheWriteMult: 1 },
  // Anthropic (compatibilidad)
  'claude-haiku-5-5':             { provider: 'anthropic',  input: 0.10,  output: 0.50,  cacheReadMult: 0.10, cacheWriteMult: 1.25 },
  'claude-sonnet-5-5':            { provider: 'anthropic',  input: 2.00,  output: 10.0,  cacheReadMult: 0.10, cacheWriteMult: 1.25 },
  'claude-opus-5-5':              { provider: 'anthropic',  input: 4.00,  output: 20.0,  cacheReadMult: 0.10, cacheWriteMult: 1.25 },
};

export const CHATBOT_MODELS = Object.keys(PRICES);

export function chatbotProviderFor(model: string): ChatbotProvider {
  if (PRICES[model]) return PRICES[model].provider;
  if (model.includes('/')) return 'openrouter';
  if (model.startsWith('gemini-')) return 'gemini';
  return 'anthropic';
}

export function chatbotRequiredEnvVar(model: string): string {
  const provider = chatbotProviderFor(model);
  if (provider === 'openrouter') return 'OPENROUTER_API_KEY';
  if (provider === 'gemini') return 'GEMINI_API_KEY';
  return 'ANTHROPIC_API_KEY';
}

export interface ChatbotUsage {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
  provider_cost_usd?: number | null;
}

export function chatbotCostUsd(model: string, u: ChatbotUsage): number {
  // OpenRouter suele reportar el costo exacto en USD facturado en usage.cost.
  if (typeof u.provider_cost_usd === 'number' && Number.isFinite(u.provider_cost_usd) && u.provider_cost_usd >= 0) {
    return u.provider_cost_usd;
  }
  const p = PRICES[model] ?? PRICES['google/gemini-3.5-flash-lite'];
  const perTok = (usd: number) => usd / 1_000_000;
  return (
    u.input_tokens * perTok(p.input) +
    (u.cache_read_input_tokens ?? 0) * perTok(p.input) * p.cacheReadMult +
    (u.cache_creation_input_tokens ?? 0) * perTok(p.input) * p.cacheWriteMult +
    u.output_tokens * perTok(p.output)
  );
}
