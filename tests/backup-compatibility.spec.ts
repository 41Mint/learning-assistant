import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function restoreFixture(page: Page, fixture: string, missingCategory: string) {
  await page.goto('/#data');
  await page.getByLabel('选择备份文件', { exact: true }).setInputFiles(
    fileURLToPath(new URL('./fixtures/' + fixture, import.meta.url)),
  );
  await expect(page.getByRole('heading', { name: '确认恢复备份', exact: true })).toBeVisible();
  await expect(page.getByText('这份备份缺少', { exact: false })).toContainText(missingCategory);
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('button', { name: '确认恢复并刷新', exact: true }).click(),
  ]);
}

test('v2 备份导入后可查看旧日志图片并保留任务进度', { tag: '@pr' }, async ({ page }) => {
  await restoreFixture(page, 'backup-v2.json', '知识词条');
  await page.goto('/#history/2026-01-05');
  const history = page.getByRole('region', { name: '历史回顾', exact: true });
  await expect(history.getByRole('heading', { name: '旧版图文笔记', exact: true })).toBeVisible();
  const image = history.getByRole('img', { name: '旧版像素示意', exact: true });
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(1);

  const { data } = await page.evaluate(async () => {
    const { createBackup } = await import('/src/utils/dataBackup.ts');
    return createBackup();
  });
  expect(data.studyLogs).toContainEqual(expect.objectContaining({
    id: 'v2-log', duration: 25, tags: ['图像'], knowledgePoints: ['像素密度'],
  }));
  expect(data.tasks).toContainEqual(expect.objectContaining({
    id: 'v2-task', title: '整理素材笔记', completed: true,
  }));
});

test('v5 备份导入后可从原日志打开代码并保留学习资料关联', { tag: '@pr' }, async ({ page }) => {
  await restoreFixture(page, 'backup-v5.json', '已删除日志');
  await page.goto('/#history/2026-01-06');
  const history = page.getByRole('region', { name: '历史回顾', exact: true });
  await expect(history.getByRole('link', { name: '位移步长', exact: true })).toBeVisible();
  await history.getByRole('link', { name: /LegacyMover\.cs/ }).click();
  await expect(page).toHaveURL(/#code\/v5-script$/);
  await expect(page.getByRole('region', { name: '脚本快照' }).locator('pre code')).toContainText('class LegacyMover');

  const { data } = await page.evaluate(async () => {
    const { createBackup } = await import('/src/utils/dataBackup.ts');
    return createBackup();
  });
  expect(data.knowledge.logLinks).toEqual([
    { id: 'v5-entry-log', entryId: 'v5-entry', logId: 'v5-log', note: '来自移动脚本试验' },
  ]);
  expect(data.growth.outcomes[0].practices).toEqual([
    { id: 'v5-practice', date: '2026-01-06', note: '通过两次移动核对距离。', logIds: ['v5-log'], entryIds: ['v5-entry'] },
  ]);
  expect(data.projectCode.links).toEqual([{ versionId: 'v5-script', target: { kind: 'log', id: 'v5-log' } }]);
});
