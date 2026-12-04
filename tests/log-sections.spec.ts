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

test('有小节的 v10 备份保留回收站、原文和图片，旧日志单独导出仍为 v9', async ({ page }) => {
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
