import { expect, test } from '@playwright/test';

test('整理未修改的小节保留其他小节，过期草稿的词条和标签可一起回退并重试', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const { useStudyLogStore } = await import('/src/store/studyLogStore.ts');
    const { useKnowledgeStore } = await import('/src/store/knowledgeStore.ts');
    const study = useStudyLogStore.getState();
    const date = '2026-01-11';
    const day = () => study.getLogByDate(date);
    study.appendToDate(date, '# 第一节\n\n保留原文');
    study.appendToDate(date, '# 第二节\n\n另一份记录');
    const snapshot = day();
    const [first, second] = snapshot.sections;
    study.saveLogSection(snapshot, { ...second, content: '另一个页签更新第二节' }, second);
    const review = useKnowledgeStore.getState().saveReviewedLog;
    review(snapshot.id, first.content, first.content, [{ kind: 'tag', tag: '已整理' }], snapshot, { section: first, original: first });
    const untouched = day().sections[0].updatedAt === first.updatedAt;
    study.saveLogSection(day(), { ...first, content: '第一节的新内容' }, first);
    const suggestions = [{ kind: 'tag', tag: '重试成功' }, { kind: 'entry', title: '整理所得', category: '', content: '来自笔记。' }];
    const entries = () => useKnowledgeStore.getState().entries.filter((entry) => entry.title === '整理所得');
    let conflict = '';
    try { review(snapshot.id, first.content, first.content, suggestions, snapshot, { section: first, original: first }); }
    catch (error) { conflict = (error as Error).message; }
    useKnowledgeStore.getState().loadKnowledge();
    const rolledBack = !entries().length && !day().tags.includes('重试成功');
    const fresh = day().sections[0];
    review(snapshot.id, fresh.content, fresh.content, suggestions, day(), { section: fresh, original: fresh });
    return { untouched, conflict, rolledBack, entries: entries().length, contents: day().sections.map((item) => item.content), tags: day().tags };
  });
  expect(result.conflict).toContain('小节已被修改');
  expect(result).toMatchObject({ untouched: true, rolledBack: true, entries: 1,
    contents: ['第一节的新内容', '另一个页签更新第二节'], tags: ['已整理', '重试成功'] });
});

test('有小节的 v10 备份保留回收站、原文和图片，旧日志单独导出仍为 v9', { tag: '@pr' }, async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const { useStudyLogStore } = await import('/src/store/studyLogStore.ts');
    const { createBackup, parseBackup, restoreBackup } = await import('/src/utils/dataBackup.ts');
    const { STORAGE_KEYS } = await import('/src/utils/storage.ts');
    const { writeImages, getImages } = await import('/src/utils/imageStorage.ts');
    const date = '2026-01-12';
    const store = useStudyLogStore.getState();
    const original = '~~~md\n# 围栏内的标题\n~~~\n\n## 旧文标题\n\n正文\n\n---\n\n附注';
    store.appendToDate(date, original);
    const legacy = await createBackup();
    await writeImages([{ id: 'section-image', name: '记录.png', blob: new Blob(['image'], { type: 'image/png' }) }]);
    store.appendToDate(date, '![图片](learning-image:section-image)');
    const saved = store.getLogByDate(date);
    store.trashLog(saved.id);
    const backup = await createBackup();
    let missingImage = '';
    try { parseBackup({ ...backup, images: [] }); } catch (error) { missingImage = (error as Error).message; }
    await writeImages([], true);
    localStorage.removeItem(STORAGE_KEYS.STUDY_LOGS);
    await restoreBackup(backup);
    store.loadLogs();
    store.restoreLog(saved.id, date);
    const log = store.getLogByDate(date);
    return {
      legacy: legacy.version, current: backup.version, missingImage, title: log.sections[0].title, same: JSON.stringify(log.sections) === JSON.stringify(saved.sections),
      originalIntact: log.sections[0].content === original, firstId: log.sections[0].id === saved.id,
      imagePresent: (await getImages()).some(({ id }) => id === 'section-image'),
    };
  });
  expect(result.missingImage).toContain('section-image');
  expect(result).toMatchObject({ legacy: 9, current: 10, title: '旧文标题', same: true, originalIntact: true, firstId: true, imagePresent: true });
});

test('日志操作栏悬停不抖动，更多菜单三项视觉与悬停反馈一致', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/#today');
  const today = page.getByRole('region', { name: '今日学习', exact: true });
  const write = today.getByRole('button', { name: '写日志', exact: true });
  const importButton = today.getByRole('button', { name: '导入 Markdown', exact: true });
  const more = today.getByRole('button', { name: '当天日志操作', exact: true });

  const beforeBox = (await importButton.boundingBox())!;
  const writeBox = (await write.boundingBox())!;
  const moreBox = (await more.boundingBox())!;
  expect(Math.abs(beforeBox.height - writeBox.height)).toBeLessThanOrEqual(1);
  expect(Math.abs(beforeBox.height - moreBox.height)).toBeLessThanOrEqual(1);

  await importButton.hover();
  const hoverBox = (await importButton.boundingBox())!;
  expect(Math.abs(hoverBox.width - beforeBox.width)).toBeLessThanOrEqual(0.5);
  expect(Math.abs(hoverBox.height - beforeBox.height)).toBeLessThanOrEqual(0.5);

  await write.click();
  await today.getByLabel('学习内容（Markdown）').fill('## 第一节：导航网格\n\n梳理烘焙参数。');
  await today.getByRole('button', { name: '保存记录', exact: true }).click();
  await today.getByRole('button', { name: '添加小节' }).click();
  await today.getByLabel('学习内容（Markdown）').fill('## 第二节：寻路代理\n\n核对避障半径。');
  await today.getByRole('button', { name: '保存记录', exact: true }).click();

  await more.click();
  const menu = page.getByRole('group', { name: '当天日志操作' });
  const items = menu.locator('> :is(button, a)');
  await expect(items).toHaveCount(3);
  const metrics = await items.evaluateAll((elements) => elements.map((el) => {
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    return {
      text: el.textContent?.trim(),
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      paddingLeft: style.paddingLeft,
      height: Math.round(box.height),
      left: Math.round(box.left),
    };
  }));
  expect(metrics.every((m) => m.fontSize === metrics[0].fontSize && m.fontWeight === metrics[0].fontWeight
    && m.paddingLeft === metrics[0].paddingLeft && m.height === metrics[0].height && m.left === metrics[0].left)).toBe(true);

  const menuImport = menu.getByRole('button', { name: '导入 Markdown', exact: true });
  const menuRelation = menu.getByRole('link', { name: '查看关系', exact: true });
  const menuDelete = menu.getByRole('button', { name: '删除当天日志', exact: true });

  await menuImport.hover();
  const importHover = await menuImport.evaluate((el) => ({ bg: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color }));
  await menuRelation.hover();
  const relationHover = await menuRelation.evaluate((el) => ({ bg: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color, outline: getComputedStyle(el).outlineStyle }));
  expect(relationHover.bg).toBe(importHover.bg);
  expect(relationHover.color).toBe(importHover.color);
  expect(relationHover.outline).toBe('none');

  await menuDelete.hover();
  const deleteHover = await menuDelete.evaluate((el) => ({
    color: getComputedStyle(el).color,
    decoration: getComputedStyle(el).textDecorationLine,
  }));
  expect(deleteHover.decoration).toBe('none');
  expect(deleteHover.color).not.toBe(importHover.color);
});
