import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function navigate(page: Page, label: string) {
  const navigation = page.getByRole('navigation', { name: '主要功能' });
  const menu = navigation.getByRole('button', { name: '页面菜单', exact: true });
  const compact = await menu.isVisible();
  if (compact) await menu.click();
  const link = navigation.getByRole('link', { name: label, exact: true });
  await link.click();
  if (compact) {
    await expect(menu).toContainText(label);
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
  } else {
    await expect(link).toHaveAttribute('aria-current', 'page');
  }
}

test('主要入口分开呈现，刷新和浏览器前后退保留入口', { tag: '@pr' }, async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '📝 今日学习记录' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '📅 学习历史' })).toBeHidden();
  await navigate(page, '成长记录');
  await expect(page).toHaveURL(/#path$/);
  await expect(page.getByRole('region', { name: '实践记录' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '📝 今日学习记录' })).toBeHidden();
  await navigate(page, '数据管理');
  await expect(page.getByRole('button', { name: '导出完整备份', exact: true })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/#path$/);
  await page.goForward();
  await expect(page).toHaveURL(/#data$/);
  await page.reload();
  await expect(page.getByRole('button', { name: '导出完整备份', exact: true })).toBeVisible();
});

test('切换入口持续计时，回到今日不重置且不会重复记时长', async ({ page }) => {
  await page.goto('/');
  await page.clock.install();
  await page.getByRole('button', { name: '▶️ 开始', exact: true }).click();
  await page.clock.runFor(2000);
  await expect(page.getByTestId('timer-display')).toHaveText('24:58');
  await navigate(page, '成长记录');
  await page.clock.runFor(3000);
  await expect(page.locator('.session-status')).toContainText('24:55');
  await navigate(page, '历史回顾');
  await page.clock.runFor(2000);
  await navigate(page, '今日学习');
  await expect(page.getByTestId('timer-display')).toHaveText('24:53');
  const duration = await page.evaluate(() => JSON.parse(localStorage.getItem('learning-assistant:study-logs') ?? '[]').reduce((sum: number, log: { duration: number }) => sum + log.duration, 0));
  expect(duration).toBe(0);
});

test('今日正文使用草稿，编辑期间计时可继续，取消与保存结果明确', async ({ page }) => {
  await page.goto('/');
  await page.clock.install();
  await page.getByRole('button', { name: '▶️ 开始', exact: true }).click();
  const write = page.locator('.study-log-card').getByRole('button', { name: '写日志', exact: true });
  await write.click();
  const editor = page.getByRole('form', { name: '今日记录编辑表单' });
  await expect(page.getByRole('button', { name: '导入 Markdown' })).toBeHidden();
  await expect(page.locator('.today-timer-column')).toHaveAttribute('inert', '');
  await page.clock.runFor(2000);
  await expect(page.locator('.session-status')).toContainText('24:58');
  await page.getByRole('button', { name: '暂停计时', exact: true }).click();
  await editor.getByLabel('学习内容（Markdown）').fill('这份草稿要取消。');
  await navigate(page, '成长记录');
  await navigate(page, '今日学习');
  await expect(editor.getByLabel('学习内容（Markdown）')).toHaveValue('这份草稿要取消。');
  await editor.getByRole('button', { name: '取消编辑', exact: true }).click();
  await expect(page.locator('.study-log-card')).not.toContainText('这份草稿要取消。');
  await expect(page.getByTestId('timer-display')).toHaveText('24:58');
  await write.click();
  await editor.getByLabel('学习内容（Markdown）').fill('## 本次记录已保存');
  await editor.getByRole('button', { name: '保存记录', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: '本次记录已保存', exact: true })).toBeVisible();
});

test('历史草稿在切换入口后保留，长笔记可用固定导航直接离开', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    const { useStudyLogStore } = await import('/src/store/studyLogStore.ts');
    useStudyLogStore.getState().appendToDate('2026-11-04', '# 回看笔记\n\n' + '学习步骤\n\n'.repeat(100));
  });
  await navigate(page, '历史回顾');
  await page.getByLabel('定位学习日期').fill('2026-11-04');
  await page.getByRole('button', { name: '编辑', exact: true }).click();
  await page.getByLabel('历史学习内容', { exact: true }).fill('尚未保存的补充内容');
  await navigate(page, '数据管理');
  await navigate(page, '历史回顾');
  await expect(page.getByLabel('历史学习内容', { exact: true })).toHaveValue('尚未保存的补充内容');
  await page.getByRole('button', { name: '取消编辑', exact: true }).click();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const navigationBox = await page.getByRole('navigation', { name: '主要功能' }).boundingBox();
  expect(navigationBox?.y).toBeLessThanOrEqual(56);
  await navigate(page, '数据管理');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test('窄屏主要入口和学习安排可操作，页面无横向溢出', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: '主要功能' });
  const menu = nav.getByRole('button', { name: '页面菜单', exact: true });
  await expect(nav.getByRole('link')).toHaveCount(0);
  await expect(nav.getByRole('button', { name: '检索资料' })).toBeVisible();
  const closed = (await nav.boundingBox())!;
  await menu.press('Enter');
  await expect(nav.getByRole('link')).toHaveCount(9);
  expect((await nav.boundingBox())!.height).toBe(closed.height);
  await page.screenshot({ path: testInfo.outputPath('mobile-menu.png') });
  await nav.getByRole('link', { name: '历史回顾', exact: true }).press('Escape');
  await expect(menu).toBeFocused();
  await expect(menu).toHaveCSS('outline-width', '1px');
  await expect(nav.getByRole('link')).toHaveCount(0);
  await menu.click();
  await nav.getByRole('button', { name: '关闭页面菜单', exact: true }).click({ position: { x: 370, y: 300 } });
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  for (const label of ['今日学习', '学习安排', '成长记录', '历史回顾', '知识词条', '知识网络', '数据管理']) {
    await navigate(page, label);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  await page.screenshot({ path: testInfo.outputPath('mobile-data.png') });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await navigate(page, '历史回顾');
  await page.screenshot({ path: testInfo.outputPath('desktop-history.png') });
  await navigate(page, '今日学习');
  await page.screenshot({ path: testInfo.outputPath('desktop-today.png') });
});

test('贴左图标侧栏悬停覆盖展开，子页支持刷新和历史记录', async ({ page }, testInfo) => {
  await page.goto('/#today');
  const nav = page.getByRole('navigation', { name: '主要功能' });
  const growth = nav.getByRole('link', { name: '成长记录', exact: true });
  const group = nav.getByRole('group', { name: '成长记录子页' });
  await expect(group.getByRole('link')).toHaveCount(2);
  const compact = (await nav.boundingBox())!;
  expect(compact).toMatchObject({ x: 0, y: 56, width: 58 });
  const main = page.getByRole('main');
  const original = await main.boundingBox();
  await expect(group.getByText('项目代码')).toBeHidden();
  await expect(group.getByRole('link', { name: '项目代码' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('desktop-rail.png') });
  await growth.hover();
  await expect(group.getByText('项目代码')).toBeVisible();
  await expect.poll(async () => (await nav.boundingBox())?.width).toBe(192);
  expect(await main.boundingBox()).toEqual(original);
  await page.screenshot({ path: testInfo.outputPath('desktop-rail-expanded.png') });
  await page.mouse.move(400, 100);
  await expect(group.getByText('项目代码')).toBeHidden();
  await expect.poll(async () => (await nav.boundingBox())?.width).toBe(compact.width);
  expect(await main.boundingBox()).toEqual(original);
  await page.getByRole('link', { name: 'Mintry 首页' }).focus();
  await page.keyboard.press('Tab');
  await expect(group.getByText('项目代码')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(nav.getByRole('group', { name: '今日学习子页' }).getByRole('link', { name: '学习安排' })).toBeFocused();
  const topics = nav.getByRole('link', { name: '参考路径与任务', exact: true });
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(topics).toBeFocused();
  await expect(topics).toHaveCSS('outline-width', '1px');
  await expect(topics).toHaveCSS('outline-offset', '-1px');
  await expect(topics).toHaveCSS('box-shadow', /0px 0px 0px 2px inset/);
  await page.keyboard.press('Shift+Tab');
  await expect(growth).toBeFocused();
  await topics.click();
  await expect(page).toHaveURL(/#path\/topics$/);
  await expect(group.getByText('参考路径与任务')).toBeHidden();
  await page.reload();
  await expect(topics).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('region', { name: '参考路径与任务' })).toBeVisible();
  await nav.getByRole('link', { name: '项目代码', exact: true }).click();
  await expect(page).toHaveURL(/#code$/);
  await page.goBack();
  await expect(topics).toHaveAttribute('aria-current', 'page');
});

test('侧栏统一外观面板默认跟随系统，宽屏不遮挡正文且可边切页边对比', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/#today');
  const root = page.locator('html');
  const navigation = page.getByRole('navigation', { name: '主要功能' });
  const themeButton = navigation.getByRole('button', { name: '切换外观', exact: true });
  const themePanel = page.getByRole('complementary', { name: '界面外观' });
  await expect(root).toHaveCSS('color-scheme', 'dark');
  await expect(themeButton).toBeInViewport();
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(root).toHaveCSS('color-scheme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(root).toHaveCSS('color-scheme', 'dark');

  await page.getByRole('button', { name: '写日志', exact: true }).click();
  const editor = page.getByLabel('学习内容（Markdown）');
  await editor.fill('今天练习 `Tilemap`。');
  await page.getByRole('button', { name: '预览', exact: true }).click();
  const code = page.getByRole('region', { name: '学习内容预览' }).locator('code');
  await expect(code).toHaveCSS('background-color', 'rgb(41, 52, 68)');

  await navigation.getByRole('button', { name: '检索资料' }).focus();
  await page.keyboard.press('Tab');
  await expect(themeButton).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(themePanel).toBeVisible();
  await expect(themePanel.getByRole('radio', { name: /跟随系统/ })).toBeFocused();
  await expect(themePanel.getByRole('radio', { name: /跟随系统/ })).toHaveAttribute('aria-checked', 'true');

  // 宽屏下推开正文，不遮挡主内容区
  const panelBox = (await themePanel.boundingBox())!;
  const contentBox = (await page.locator('.app-content').boundingBox())!;
  expect(contentBox.x).toBeGreaterThanOrEqual(panelBox.x + panelBox.width - 1);

  await page.keyboard.press('ArrowRight');
  await expect(themePanel.getByRole('radio', { name: '日间', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  // 切换后保持面板打开，且只展示当前明暗模式的风格卡片
  await expect(themePanel).toBeVisible();
  await expect(themePanel.getByRole('radiogroup', { name: '选择界面风格' }).getByRole('radio')).toHaveCount(4);
  await expect(root).toHaveCSS('background-color', 'rgb(243, 246, 250)');
  await expect(root).toHaveCSS('color-scheme', 'light');
  await expect(code).toHaveCSS('background-color', 'rgb(241, 243, 245)');

  // 切到其他功能页时主题面板依然保持打开
  await navigation.getByRole('link', { name: '成长记录', exact: true }).click();
  await expect(page).toHaveURL(/#path$/);
  await expect(themePanel).toBeVisible();
  await themePanel.getByRole('radio', { name: '终端日间' }).click();
  await expect(root).toHaveAttribute('data-skin', 'terminal');

  await themePanel.getByRole('radio', { name: '经典日间' }).click();
  await themePanel.getByRole('button', { name: '关闭外观面板' }).click();
  await expect(themePanel).toBeHidden();
  await expect(themeButton).toBeFocused();

  await navigation.getByRole('link', { name: '今日学习', exact: true }).click();
  await page.getByRole('button', { name: '源码', exact: true }).click();
  await expect(editor).toHaveValue('今天练习 `Tilemap`。');
  await expect(editor).toHaveCSS('color-scheme', 'light');

  await page.reload();
  await expect(themeButton).toBeInViewport();
  await expect(root).toHaveCSS('color-scheme', 'light');

  await themeButton.click();
  await themePanel.getByRole('radio', { name: /跟随系统/ }).click();
  await expect(root).toHaveCSS('color-scheme', 'dark');
});

test('统一外观面板可切换经典与终端等风格，并兼容旧版主题和风格存储键', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded-legacy')) {
      sessionStorage.setItem('seeded-legacy', '1');
      localStorage.setItem('learning-assistant:theme', 'dark');
      localStorage.setItem('learning-assistant:skin', 'terminal');
    }
  });
  await page.goto('/#today');
  const root = page.locator('html');
  const navigation = page.getByRole('navigation', { name: '主要功能' });
  const themeButton = navigation.getByRole('button', { name: '切换外观', exact: true });
  const themePanel = page.getByRole('complementary', { name: '界面外观' });

  await expect(root).toHaveAttribute('data-skin', 'terminal');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(root).toHaveCSS('background-color', 'rgb(14, 15, 17)');

  await themeButton.click();
  await expect(themePanel.getByRole('radio', { name: '终端夜间' })).toHaveAttribute('aria-checked', 'true');
  await themePanel.getByRole('radio', { name: '日间', exact: true }).click();
  await expect(root).toHaveAttribute('data-skin', 'terminal');
  await expect(root).toHaveAttribute('data-theme', 'light');
  await expect(root).toHaveCSS('background-color', 'rgb(227, 228, 224)');

  await page.reload();
  await expect(root).toHaveAttribute('data-skin', 'terminal');
  await expect(root).toHaveAttribute('data-theme', 'light');

  await themeButton.click();
  await themePanel.getByRole('radio', { name: '引力日间' }).click();
  await expect(root).toHaveAttribute('data-skin', 'gravity');
  await expect(root).toHaveAttribute('data-theme', 'light');
  await expect(root).toHaveCSS('background-color', 'rgb(240, 244, 249)');

  await page.reload();
  await expect(root).toHaveAttribute('data-skin', 'gravity');
  await expect(root).toHaveAttribute('data-theme', 'light');

  await themeButton.click();
  await themePanel.getByRole('button', { name: '切换到夜间模式', exact: true }).click();
  await expect(root).toHaveAttribute('data-skin', 'gravity');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(root).toHaveCSS('background-color', 'rgb(19, 19, 20)');

  await themePanel.getByRole('radio', { name: '墨码夜间' }).click();
  await expect(root).toHaveAttribute('data-skin', 'codex');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(root).toHaveCSS('background-color', 'rgb(13, 13, 13)');

  await page.reload();
  await expect(root).toHaveAttribute('data-skin', 'codex');
  await expect(root).toHaveAttribute('data-theme', 'dark');

  await themeButton.click();
  await themePanel.getByRole('button', { name: '切换到日间模式', exact: true }).click();
  await expect(root).toHaveAttribute('data-skin', 'codex');
  await expect(root).toHaveAttribute('data-theme', 'light');
  await expect(root).toHaveCSS('background-color', 'rgb(247, 247, 248)');

  await themePanel.getByRole('radio', { name: '经典日间' }).click();
  await expect(root).not.toHaveAttribute('data-skin');
  await expect(root).toHaveAttribute('data-theme', 'light');
  await expect(root).toHaveCSS('background-color', 'rgb(243, 246, 250)');
});

test('低高度窄屏的外观按钮在抽屉底部，切换后可继续操作导航', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 380 });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto('/#today');
  const navigation = page.getByRole('navigation', { name: '主要功能' });
  const menu = navigation.getByRole('button', { name: '页面菜单', exact: true });
  const themeButton = navigation.getByRole('button', { name: '切换外观', exact: true });
  const themePanel = page.getByRole('complementary', { name: '界面外观' });
  await expect(themeButton).toBeHidden();
  await menu.click();
  await expect(themeButton).toBeInViewport({ ratio: 1 });
  const bounds = (await themeButton.boundingBox())!;
  expect(bounds.y + bounds.height).toBeGreaterThan(350);

  await themeButton.click();
  await expect(themePanel).toBeVisible();
  await themePanel.getByRole('radio', { name: '夜间', exact: true }).click();
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
  await page.keyboard.press('Escape');
  await expect(themePanel).toBeHidden();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await expect(themeButton).toBeFocused();
  await expect(themeButton).toBeInViewport({ ratio: 1 });
  await navigation.getByRole('link', { name: '数据管理', exact: true }).click();
  await expect(page).toHaveURL(/#data$/);
  await expect(themeButton).toBeHidden();
  await expect(navigation.getByRole('button', { name: '检索资料' })).toBeInViewport();
});
