import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo, Socket } from 'node:net';
import { mock } from 'node:test';
import { expect, test } from '@playwright/test';
import { createServer as createViteServer } from 'vite';
import type { ViteDevServer } from 'vite';
import { readAssistantModelSettings, requestModelCompletion } from '../server/assistantModel';
import type { ModelMessage } from '../server/assistantModel';
import { logReviewPlugin } from '../server/logReview';

test('已有 DeepSeek 配置继续选择原接口和模型', { tag: '@pr' }, () => {
  const env = { DEEPSEEK_API_KEY: 'test-deepseek-key' };
  expect(readAssistantModelSettings(env)).toEqual({
    provider: 'deepseek',
    endpoint: 'https://api.deepseek.com/chat/completions',
    model: 'deepseek-flash',
    apiKey: 'test-deepseek-key',
  });
  expect(readAssistantModelSettings({ ...env, DEEPSEEK_MODEL: 'test-other-model' }))
    .toMatchObject({ model: 'test-other-model' });
  expect(readAssistantModelSettings({})).toHaveProperty('error');
});

test('兼容配置接受完整接口地址和免鉴权服务，配置缺失时提示补全', { tag: '@pr' }, () => {
  const env = { ASSISTANT_PROVIDER: 'openai-compatible', DEEPSEEK_API_KEY: 'test-deepseek-key' };
  expect(readAssistantModelSettings({
    ...env, ASSISTANT_BASE_URL: ' http://127.0.0.1:8123/v1/chat/completions/ ', ASSISTANT_MODEL: 'local-model',
  })).toEqual({
    provider: 'openai-compatible',
    endpoint: 'http://127.0.0.1:8123/v1/chat/completions',
    model: 'local-model',
    apiKey: '',
  });
  expect(readAssistantModelSettings({ ...env, ASSISTANT_MODEL: 'local-model' }))
    .toHaveProperty('error', expect.stringContaining('ASSISTANT_BASE_URL'));
  expect(readAssistantModelSettings({ ...env, ASSISTANT_BASE_URL: 'http://example.org/v1', ASSISTANT_MODEL: 'remote-model' }))
    .toHaveProperty('error', expect.stringContaining('HTTPS'));
});

const connectionConfig = {
  provider: 'openai-compatible' as const,
  endpoint: 'http://127.0.0.1:8123/v1/chat/completions',
  model: 'test-model',
  apiKey: '',
};
const connectionMessages: ModelMessage[] = [{ role: 'user', content: '什么是预制体？' }];

test('连接尚未建立时最多重试一次，持续失败时保留网络错误码', { tag: '@pr' }, async () => {
  let failures = 1;
  const transport = mock.method(globalThis, 'fetch', async () => {
    if (failures > 0) {
      failures -= 1;
      throw new TypeError('fetch failed', { cause: { code: 'EAI_AGAIN' } });
    }
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content: '预制体是可复用模板。' } }] });
  });
  try {
    await expect(requestModelCompletion(connectionConfig, connectionMessages, AbortSignal.timeout(5000)))
      .resolves.toBe('预制体是可复用模板。');
    expect(transport.mock.callCount()).toBe(2);
    expect(transport.mock.calls[0].arguments).toEqual(transport.mock.calls[1].arguments);

    failures = 3;
    await expect(requestModelCompletion(connectionConfig, connectionMessages, AbortSignal.timeout(5000)))
      .rejects.toThrow('连接模型服务失败（EAI_AGAIN）');
    expect(transport.mock.callCount()).toBe(4);
  } finally {
    transport.mock.restore();
  }
});

test('请求可能已经到达服务时，连接中断由用户决定是否再发送', { tag: '@pr' }, async () => {
  const transport = mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('fetch failed', { cause: { code: 'UND_ERR_SOCKET', socket: { bytesWritten: 300 } } });
  });
  try {
    await expect(requestModelCompletion(connectionConfig, connectionMessages, AbortSignal.timeout(5000)))
      .rejects.toThrow('连接模型服务失败（UND_ERR_SOCKET）');
    expect(transport.mock.callCount()).toBe(1);
  } finally {
    transport.mock.restore();
  }
});

test('取消模型请求同时取消等待中的连接重试', { tag: '@pr' }, async () => {
  const controller = new AbortController();
  const transport = mock.method(globalThis, 'fetch', async () => {
    setTimeout(() => controller.abort(), 0);
    throw new TypeError('fetch failed', { cause: { code: 'ECONNREFUSED' } });
  });
  try {
    await expect(requestModelCompletion(connectionConfig, connectionMessages, controller.signal))
      .rejects.toThrow('模型请求已超时或取消。');
    expect(transport.mock.callCount()).toBe(1);
  } finally {
    transport.mock.restore();
  }
});

test('本机中间件通过兼容服务完成问答、日志整理和练习推荐', { tag: '@pr' }, async ({ request }) => {
  const answer = '预制体是可复用的游戏对象模板。';
  const queries = { queries: ['预制体'] };
  const review = { summary: '记录了预制体复用。', suggestions: [{ kind: 'tag', tag: '预制体', evidence: '用预制体生成道具' }] };
  const recommendations = { suggestions: [{
    title: '验证实例覆盖', action: '在场景中放入两个预制体实例。', done: '只有一个实例使用覆盖值。', sources: [1],
  }] };
  const conversation = { answer: '可以从学习日志查看原文。', options: ['列出近期日志'],
    action: { kind: 'findLog', query: '', recentCount: 2 } };
  const jsonExample = '配置示例。\n\n```json\n{"theme":"dark"}\n```';
  const replies = [
    { content: answer },
    { content: '```json\n' + JSON.stringify(queries) + '\n```' },
    { content: JSON.stringify(review) },
    { content: JSON.stringify(recommendations) },
    { status: 401, content: '上游的内部鉴权信息' },
    { content: answer },
    { content: '我会帮你找日志。\n\n```json\n' + JSON.stringify(conversation) + '\n```' },
    { content: jsonExample },
    { content: '我会帮你找日志。\n\n```json\n{"answer":"可以查看日志","action":\n```' },
  ];
  const sockets = new Set<Socket>();
  const calls: { method?: string; path?: string; authorization?: string; body: unknown }[] = [];
  const upstream = createServer(async (incoming, outgoing) => {
    sockets.add(incoming.socket);
    const chunks: Buffer[] = [];
    for await (const chunk of incoming) chunks.push(chunk);
    const reply = replies[calls.length];
    calls.push({
      method: incoming.method, path: incoming.url, authorization: incoming.headers.authorization,
      body: JSON.parse(Buffer.concat(chunks).toString('utf8')),
    });
    outgoing.writeHead(reply?.status ?? (reply ? 200 : 500), { 'Content-Type': 'application/json' });
    outgoing.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: reply?.content } }] }));
  });
  upstream.listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  const { port: upstreamPort } = upstream.address() as AddressInfo;

  let app: ViteDevServer | undefined;
  try {
    app = await createViteServer({
      configFile: false,
      plugins: [logReviewPlugin(readAssistantModelSettings({
        ASSISTANT_PROVIDER: 'openai-compatible',
        ASSISTANT_BASE_URL: `http://127.0.0.1:${upstreamPort}/gateway/v1/`,
        ASSISTANT_MODEL: 'test-model',
        ASSISTANT_API_KEY: 'test-compatible-key',
        DEEPSEEK_API_KEY: 'test-deepseek-key',
      }))],
      optimizeDeps: { noDiscovery: true },
      server: { host: '127.0.0.1', port: 0, hmr: false },
    });
    await app.listen();
    const address = app.httpServer?.address();
    if (!address || typeof address === 'string') throw new Error('未取得本机 Vite 测试端口。');
    const origin = `http://127.0.0.1:${address.port}`;
    const chat = { question: '什么是预制体？', history: [] };
    const log = { text: '今天在两个场景中用预制体生成道具。' };
    const cases = [
      { path: '/api/assistant-chat', data: chat, expected: { answer } },
      { path: '/api/log-review', data: { ...log, stage: 'plan' }, expected: queries },
      { path: '/api/log-review', data: { ...log, stage: 'suggest', context: {} }, expected: review },
      { path: '/api/growth-suggestions',
        data: { focus: 'Unity', exclude: [], sources: [{ kind: 'log', title: '预制体复用', excerpt: log.text }] },
        expected: recommendations },
      { path: '/api/assistant-chat', data: chat, status: 502,
        expected: { error: '模型服务认证失败，请核对本机配置中的密钥后重启。' } },
      { path: '/api/assistant-chat', data: chat, expected: { answer } },
      { path: '/api/assistant-chat', data: { ...chat, question: '能帮我找到之前写过的日志吗？' }, expected: conversation },
      { path: '/api/assistant-chat', data: { ...chat, question: '给一个外观配置的 JSON 示例。' }, expected: { answer: jsonExample } },
      { path: '/api/assistant-chat', data: { ...chat, question: '能帮我找日志吗？' }, status: 502,
        expected: { error: '模型没有返回可读的对话回复，请重试。' } },
    ];
    for (const { path, data, expected, status = 200 } of cases) {
      const result = await request.post(origin + path, { data, headers: { Origin: origin } });
      expect(result.status(), path).toBe(status);
      expect(await result.json(), path).toEqual(expected);
    }
    expect(calls).toHaveLength(cases.length);
    expect(sockets.size).toBe(calls.length);
    for (const call of calls) {
      expect(call).toEqual({
        method: 'POST', path: '/gateway/v1/chat/completions', authorization: 'Bearer test-compatible-key',
        body: { model: 'test-model', messages: expect.any(Array) },
      });
    }
  } finally {
    await app?.close();
    await once(upstream.close(), 'close');
  }
});
