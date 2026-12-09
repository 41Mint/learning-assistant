import { setTimeout as delay } from 'node:timers/promises';
import { CHAT_ANSWER_LIMIT } from '../src/types/assistantChat.ts';
import { reviewRecord, reviewText } from '../src/types/logReview.ts';

export type ModelMessage = { role: 'system' | 'user' | 'assistant'; content: string };

type ModelConfig = {
  provider: 'deepseek' | 'openai-compatible';
  endpoint: string;
  model: string;
  apiKey: string;
};

export type AssistantModelSettings = ModelConfig | { error: string };

export function readAssistantModelSettings(env: Record<string, string | undefined>): AssistantModelSettings {
  const provider = env.ASSISTANT_PROVIDER?.trim() || 'deepseek';
  if (provider === 'deepseek') {
    const apiKey = env.DEEPSEEK_API_KEY?.trim();
    if (!apiKey) {
      return { error: '尚未配置模型服务。请在项目根目录的 .env.local 中填写 DEEPSEEK_API_KEY 或配置 OpenAI 兼容服务，再重启。' };
    }
    return {
      provider, apiKey,
      endpoint: 'https://api.deepseek.com/chat/completions',
      model: env.DEEPSEEK_MODEL?.trim() || 'deepseek-flash',
    };
  }
  if (provider !== 'openai-compatible') {
    return { error: '请将 .env.local 中的 ASSISTANT_PROVIDER 设为 deepseek 或 openai-compatible 后重启。' };
  }

  const baseUrl = env.ASSISTANT_BASE_URL?.trim();
  const model = env.ASSISTANT_MODEL?.trim();
  if (!baseUrl || !model) {
    return { error: '请在 .env.local 中填写 ASSISTANT_BASE_URL 和 ASSISTANT_MODEL 后重启。' };
  }

  let endpoint: URL;
  try { endpoint = new URL(baseUrl); }
  catch { return { error: 'ASSISTANT_BASE_URL 无效，请在 .env.local 中填写完整的服务地址后重启。' }; }
  const localHttp = endpoint.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname);
  if ((endpoint.protocol !== 'https:' && !localHttp) || endpoint.username || endpoint.password
    || baseUrl.includes('?') || baseUrl.includes('#')) {
    return { error: 'ASSISTANT_BASE_URL 请使用 HTTPS 或本机 HTTP 地址。密钥请单独填写，地址中须省去用户名、密码、查询参数和锚点。' };
  }

  const path = endpoint.pathname.replace(/\/+$/, '');
  endpoint.pathname = path.endsWith('/chat/completions') ? path : `${path}/chat/completions`;
  return { provider, endpoint: endpoint.href, model, apiKey: env.ASSISTANT_API_KEY?.trim() ?? '' };
}

const upstreamErrors: Partial<Record<number, string>> = {
  400: '模型服务拒绝了请求，请核对模型配置。',
  401: '模型服务认证失败，请核对本机配置中的密钥后重启。',
  402: '模型服务的账户余额不足，请检查账户。',
  403: '模型服务拒绝访问，请检查密钥和账户权限。',
  404: '找不到模型接口或指定模型，请核对服务地址和模型名称。',
  429: '模型服务请求过多或额度不足，请检查额度或稍后重试。',
};

export class AssistantModelError extends Error {}

const cancelled = '模型请求已超时或取消。';
const retryableConnectCodes = new Set(['EAI_AGAIN', 'ECONNREFUSED', 'UND_ERR_CONNECT_TIMEOUT']);

function connectionCause(error: unknown): Record<string, unknown> | undefined {
  return error instanceof Error && reviewRecord(error.cause) ? error.cause : undefined;
}

function connectionCode(cause: Record<string, unknown> | undefined): string {
  return typeof cause?.code === 'string' && /^[A-Z][A-Z0-9_]{1,39}$/.test(cause.code) ? cause.code : '';
}

async function fetchModel(endpoint: string, init: RequestInit & { signal: AbortSignal }): Promise<Response> {
  const { signal } = init;
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await fetch(endpoint, init);
    } catch (error) {
      if (signal.aborted) throw new AssistantModelError(cancelled);
      const cause = connectionCause(error);
      const code = connectionCode(cause);
      const noRequestBytesSent = code === 'UND_ERR_SOCKET' && reviewRecord(cause?.socket) && cause.socket.bytesWritten === 0;
      // Once the server may have received the POST, leave resubmission to the user.
      if (attempt > 0 || (!retryableConnectCodes.has(code) && !noRequestBytesSent)) {
        throw new AssistantModelError(`连接模型服务失败${code ? `（${code}）` : ''}，请检查服务地址和网络后重试。`);
      }
      try { await delay(300, undefined, { signal }); }
      catch { throw new AssistantModelError(cancelled); }
    }
  }
}

export async function requestModelCompletion(
  config: ModelConfig, messages: ModelMessage[], signal: AbortSignal, json = false,
): Promise<string> {
  // Keep successive model calls off sockets that may have been closed while idle.
  const headers: Record<string, string> = { 'Content-Type': 'application/json', Connection: 'close' };
  if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
  const body = config.provider === 'deepseek'
    ? { model: config.model, messages, thinking: { type: 'disabled' }, max_tokens: 2400,
      ...(json ? { response_format: { type: 'json_object' } } : {}) }
    : { model: config.model, messages };

  const response = await fetchModel(config.endpoint, {
    method: 'POST', headers, body: JSON.stringify(body), signal, redirect: 'error',
  });
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw new AssistantModelError(upstreamErrors[response.status] ?? '模型服务暂时无法完成请求，请稍后重试。');
  }

  try {
    const result = await response.json() as { choices?: { finish_reason?: string; message?: { content?: string } }[] };
    const choice = result.choices?.[0];
    const content = reviewText(choice?.message?.content, CHAT_ANSWER_LIMIT);
    if (!content || !choice || (choice.finish_reason !== 'stop' && (json || choice.finish_reason !== 'length'))) throw new Error();
    if (json) return content.replace(/^```(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n```$/i, '$1').trim();
    return choice.finish_reason === 'length' ? content + '\n\n（回复已截断，可继续追问。）' : content;
  } catch (error) {
    if (signal.aborted) throw new AssistantModelError(cancelled);
    const code = connectionCode(connectionCause(error));
    if (code) throw new AssistantModelError(`接收模型回复时连接中断（${code}），请重试。`);
    throw new AssistantModelError('模型服务返回了空白或不完整的结果，请重试。');
  }
}
