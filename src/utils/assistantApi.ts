import { IS_PAGES_PREVIEW } from './workspaceMode';

export async function fetchAssistantApi(endpoint: string, init: RequestInit): Promise<Response> {
  if (IS_PAGES_PREVIEW) throw new Error('请在本机启动 Mintry 并配置 DeepSeek 后使用模型功能。');
  return fetch(endpoint, init);
}
