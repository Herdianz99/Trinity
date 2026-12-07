// Adaptador OpenAI-compatible para el chatbot (OpenRouter y Google Gemini API directa).
// Traduce el historial canonico guardado en ChatbotMessage.apiContent (formato bloques
// text/image/tool_use/tool_result) al formato Chat Completions y normaliza la respuesta
// de vuelta a bloques canonicos. Asi el bucle de herramientas, price-guard, venta cruzada,
// totem y conversaciones previas funcionan identico sin migracion de BD.

import type Anthropic from '@anthropic-ai/sdk';
import { randomUUID } from 'crypto';
import type { ChatbotProvider, ChatbotUsage } from './chatbot-pricing';

export interface OpenAiTool {
  type: 'function';
  function: {
    name: string;
    description?: string;
    parameters: Record<string, unknown>;
  };
}

export interface OpenAiMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null | Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }>;
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: { name: string; arguments: string };
  }>;
  tool_call_id?: string;
}

export interface NormalizedLlmResponse {
  stopReason: 'tool_use' | 'end_turn' | 'max_tokens' | 'other';
  rawStopReason: string;
  content: Anthropic.ContentBlock[];
  usage: ChatbotUsage;
}

export class LlmHttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'LlmHttpError';
    this.status = status;
  }
}

export function toOpenAiTools(tools: Anthropic.Tool[]): OpenAiTool[] {
  return tools.map((t) => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: (t.input_schema ?? { type: 'object', properties: {} }) as Record<string, unknown>,
    },
  }));
}

function stringifyToolResult(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    const texts = content
      .map((c: any) => (typeof c === 'string' ? c : c?.type === 'text' ? String(c.text ?? '') : JSON.stringify(c)))
      .filter(Boolean);
    return texts.join('\n') || '{}';
  }
  if (content === null || content === undefined) return '{}';
  return JSON.stringify(content);
}

// Convierte historial canonico (Anthropic.MessageParam[]) al formato OpenAI Chat Completions.
export function toOpenAiMessages(systemPrompt: string, turns: Anthropic.MessageParam[]): OpenAiMessage[] {
  const out: OpenAiMessage[] = [{ role: 'system', content: systemPrompt }];

  for (const turn of turns) {
    if (typeof turn.content === 'string') {
      out.push({ role: turn.role, content: turn.content });
      continue;
    }
    const blocks = Array.isArray(turn.content) ? (turn.content as any[]) : [];

    if (turn.role === 'user') {
      const toolResults = blocks.filter((b) => b?.type === 'tool_result');
      const otherBlocks = blocks.filter((b) => b?.type !== 'tool_result');

      for (const tr of toolResults) {
        out.push({
          role: 'tool',
          tool_call_id: String(tr.tool_use_id || ''),
          content: stringifyToolResult(tr.content),
        });
      }

      if (otherBlocks.length > 0) {
        const hasImages = otherBlocks.some((b) => b?.type === 'image');
        if (!hasImages) {
          const text = otherBlocks
            .filter((b) => b?.type === 'text')
            .map((b) => String(b.text ?? ''))
            .join('\n')
            .trim();
          if (text) out.push({ role: 'user', content: text });
        } else {
          const parts: Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }> = [];
          for (const b of otherBlocks) {
            if (b?.type === 'image' && b.source?.type === 'url' && b.source?.url) {
              parts.push({ type: 'image_url', image_url: { url: String(b.source.url) } });
            } else if (b?.type === 'image' && b.source?.type === 'base64' && b.source?.data) {
              const mime = b.source.media_type || 'image/jpeg';
              parts.push({ type: 'image_url', image_url: { url: `data:${mime};base64,${b.source.data}` } });
            } else if (b?.type === 'text' && b.text) {
              parts.push({ type: 'text', text: String(b.text) });
            }
          }
          if (parts.length > 0) out.push({ role: 'user', content: parts });
        }
      }
      continue;
    }

    if (turn.role === 'assistant') {
      const text = blocks
        .filter((b) => b?.type === 'text' && typeof b.text === 'string')
        .map((b) => b.text as string)
        .join('\n')
        .trim();
      const toolCalls = blocks
        .filter((b) => b?.type === 'tool_use')
        .map((b) => ({
          id: String(b.id || `call_${randomUUID().slice(0, 8)}`),
          type: 'function' as const,
          function: {
            name: String(b.name || ''),
            arguments: JSON.stringify(b.input ?? {}),
          },
        }));

      if (text || toolCalls.length > 0) {
        out.push({
          role: 'assistant',
          content: text || null,
          ...(toolCalls.length > 0 ? { tool_calls: toolCalls } : {}),
        });
      }
    }
  }

  return out;
}

function safeParseArgs(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  if (typeof raw !== 'string' || !raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function extractMessageText(content: unknown): string {
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part: any) => (typeof part === 'string' ? part : part?.type === 'text' ? String(part.text ?? '') : ''))
      .filter(Boolean)
      .join('\n')
      .trim();
  }
  return '';
}

export function parseOpenAiChatResponse(data: any): NormalizedLlmResponse {
  const choice = data?.choices?.[0];
  const msg = choice?.message ?? {};
  const finishReason = String(choice?.finish_reason ?? 'unknown');

  const content: Anthropic.ContentBlock[] = [];
  const text = extractMessageText(msg.content);
  if (text) {
    content.push({ type: 'text', text, citations: null } as unknown as Anthropic.ContentBlock);
  }

  const rawToolCalls = Array.isArray(msg.tool_calls) ? msg.tool_calls : [];
  for (let i = 0; i < rawToolCalls.length; i++) {
    const tc = rawToolCalls[i];
    const name = String(tc?.function?.name ?? '').trim();
    if (!name) continue;
    content.push({
      type: 'tool_use',
      id: String(tc?.id || `call_${i}_${randomUUID().slice(0, 8)}`),
      name,
      input: safeParseArgs(tc?.function?.arguments),
    } as unknown as Anthropic.ContentBlock);
  }

  // Gemini/OpenRouter a veces devuelve finish_reason="stop" aun cuando incluye tool_calls.
  let stopReason: NormalizedLlmResponse['stopReason'];
  if (rawToolCalls.length > 0 && content.some((b) => b.type === 'tool_use')) {
    stopReason = 'tool_use';
  } else if (finishReason === 'stop' || finishReason === 'end_turn') {
    stopReason = 'end_turn';
  } else if (finishReason === 'length' || finishReason === 'max_tokens') {
    stopReason = 'max_tokens';
  } else {
    stopReason = 'other';
  }

  const rawUsage = data?.usage ?? {};
  const promptTokens = Number(rawUsage.prompt_tokens ?? 0) || 0;
  const cachedTokens = Number(rawUsage.prompt_tokens_details?.cached_tokens ?? 0) || 0;
  const completionTokens = Number(rawUsage.completion_tokens ?? 0) || 0;
  const providerCost = typeof rawUsage.cost === 'number' && Number.isFinite(rawUsage.cost)
    ? rawUsage.cost
    : null;

  return {
    stopReason,
    rawStopReason: finishReason,
    content,
    usage: {
      input_tokens: Math.max(0, promptTokens - cachedTokens),
      output_tokens: completionTokens,
      cache_read_input_tokens: cachedTokens,
      cache_creation_input_tokens: 0,
      provider_cost_usd: providerCost,
    },
  };
}

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

export async function callOpenAiCompatibleChat(params: {
  provider: Extract<ChatbotProvider, 'openrouter' | 'gemini'>;
  baseUrl: string;
  apiKey: string;
  model: string;
  systemPrompt: string;
  turns: Anthropic.MessageParam[];
  tools: Anthropic.Tool[];
  toolChoice?: 'auto' | 'none';
  effort?: string;
  maxTokens?: number;
}): Promise<NormalizedLlmResponse> {
  const url = `${params.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const effort = (params.effort === 'medium' || params.effort === 'high' ? params.effort : 'low') as 'low' | 'medium' | 'high';

  const body: Record<string, unknown> = {
    model: params.model,
    messages: toOpenAiMessages(params.systemPrompt, params.turns),
    tools: toOpenAiTools(params.tools),
    tool_choice: params.toolChoice ?? 'auto',
    max_tokens: params.maxTokens ?? 4096,
    temperature: 0.2,
  };

  // Controla el presupuesto de razonamiento en Gemini 2.5 Flash para mantener baja latencia y costo.
  if (params.provider === 'openrouter') {
    body.reasoning = { effort };
  } else {
    body.reasoning_effort = effort;
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${params.apiKey}`,
  };
  if (params.provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://trinityerp.app';
    headers['X-Title'] = 'Trinity ERP Chatbot';
  }

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(60_000),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        if (attempt === 0 && RETRYABLE_STATUSES.has(res.status)) {
          await new Promise((r) => setTimeout(r, 1000));
          continue;
        }
        throw new LlmHttpError(res.status, `HTTP ${res.status}: ${text.slice(0, 300)}`);
      }

      const json = await res.json();
      if (json?.error) {
        const code = Number(json.error?.code ?? 500) || 500;
        throw new LlmHttpError(code, String(json.error?.message || JSON.stringify(json.error)));
      }
      return parseOpenAiChatResponse(json);
    } catch (err) {
      lastErr = err;
      if (err instanceof LlmHttpError) throw err;
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}
