import { expect, test } from '@playwright/test';

test.use({ colorScheme: 'light' });

test('Pages 在子路径打开样例，保留试用修改并允许恢复', async ({ page }) => {
  await page.goto('./');
  await expect(page).toHaveURL(/\/mintry\/$/);
  await expect(page.getByText('测试工作区', { exact: true })).toBeVisible();
  const today = page.getByRole('region', { name: '今日学习', exact: true });
  await expect(today.getByRole('heading', { name: '检查预制体实例', exact: true })).toBeVisible();

  const favicon = await page.locator('link[rel="icon"]').evaluate((link: HTMLLinkElement) => link.href);
  expect(new URL(favicon).pathname).toBe('/mintry/learning-assistant.svg');
  const icon = await page.request.get(favicon);
  expect(icon.ok()).toBe(true);
  expect(icon.headers()['content-type']).toContain('image/svg+xml');

  await page.goto('./#history/2026-10-05');
  const image = page.getByRole('img', { name: '拾取物预制体与两个场景实例示意图' });
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((item: HTMLImageElement) => item.naturalWidth)).toBe(640);

  await page.getByRole('link', { name: '数据管理', exact: true }).click();
  const trash = page.getByRole('region', { name: '回收站', exact: true });
  await trash.getByRole('link', { name: '词条', exact: true }).click();
  await expect(trash.getByText('早期生成器参数', { exact: true })).toBeVisible();
  await trash.getByRole('button', { name: '恢复词条', exact: true }).click();
  await page.getByRole('dialog', { name: '恢复词条', exact: true }).getByRole('button', { name: '确认恢复' }).click();
  await expect(trash.getByText('暂无已删除的词条。')).toBeVisible();
  await page.reload();
  await expect(trash.getByText('暂无已删除的词条。')).toBeVisible();

  await page.getByRole('button', { name: '开发者工具', exact: true }).click();
  const tools = page.getByRole('region', { name: '开发者工具', exact: true });
  await expect(tools.getByRole('link', { name: '返回个人工作区' })).toHaveCount(0);
  await expect(tools.getByRole('group', { name: '生成模拟日志' })).toHaveCount(0);
  await tools.getByRole('button', { name: '恢复示例数据' }).click();
  const reset = page.getByRole('dialog', { name: '恢复示例数据', exact: true });
  await Promise.all([page.waitForEvent('load'), reset.getByRole('button', { name: '确认恢复' }).click()]);
  await expect(trash.getByText('早期生成器参数', { exact: true })).toBeVisible();
});

test('Pages 保留智能体的本地检索，模型操作提示本机配置', async ({ page }) => {
  const apiRequests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.includes('/api/')) apiRequests.push(request.url());
  });

  await page.goto('./');
  await page.getByRole('button', { name: '打开学习智能体', exact: true }).click();
  const assistant = page.getByRole('dialog', { name: '学习智能体' });
  await expect(assistant.getByRole('link', { name: '本地安装与配置' })).toHaveAttribute('href', /#配置学习智能体$/);
  await assistant.getByText('看看可以做什么', { exact: true }).click();
  await assistant.getByRole('button', { name: /^查找资料/ }).click();
  const results = assistant.getByRole('region', { name: '查找资料' });
  await results.getByRole('combobox', { name: '资料类型' }).selectOption('history');
  await results.getByRole('textbox', { name: '检索关键词' }).fill('预制体');
  await expect(results.getByRole('link', { name: /在两个场景验证预制体引用/ })).toBeVisible();

  await assistant.getByRole('textbox', { name: '输入问题' }).fill('这些记录是怎么验证预制体复用的？');
  await assistant.getByRole('button', { name: '按结果回答', exact: true }).click();
  await expect(assistant.getByRole('alert')).toHaveText('请在本机启动 Mintry 并配置模型服务后使用此功能。');
  await expect(results).toBeVisible();
  expect(apiRequests).toEqual([]);
});
