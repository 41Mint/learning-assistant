import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const DEMO = '/?workspace=knowledge-demo';
const TASK = '验证预制体更新会影响哪些实例';
const EXERCISE = '观察预制体实例的覆盖值';

async function choosePlanItem(period: Locator, name: string, kind: '练习' | '任务' = '练习') {
  await period.getByRole('button', { name: '添加安排' }).click();
  const editor = period.getByRole('form', { name: '添加学习安排' });
  await editor.getByRole('group', { name: '安排类型' }).getByRole('button', { name: kind, exact: true }).click();
  await editor.getByRole('combobox', { name: '已有' + kind }).fill(name);
  await editor.getByRole('option', { name }).click();
  return editor;
}

test('时段内展开安排，按优先级排列并拖到另一时段，可从新建表单或菜单设置学习目标', async ({ page }) => {
  await page.goto(DEMO + '#today');
  const today = page.getByRole('region', { name: '今日学习', exact: true });
  await today.getByRole('button', { name: '清除当前目标' }).click();
  await expect(today.getByRole('link', { name: '学习安排', exact: true })).toHaveCount(0);
  const navLink = page.getByRole('group', { name: '今日学习子页' }).getByRole('link', { name: '学习安排', exact: true });
  await navLink.click();
  await expect(navLink).toHaveAttribute('aria-current', 'page');

  const plan = page.getByRole('region', { name: '按日学习安排' });
  const morning = plan.getByRole('region', { name: '上午' });
  const evening = plan.getByRole('region', { name: '晚上' });
  await expect(morning).toContainText('暂无安排');
  const task = await choosePlanItem(morning, TASK, '任务');
  await expect(task.getByLabel('日期', { exact: true })).toHaveValue(await plan.getByLabel('安排日期').inputValue());
  await expect(task.getByRole('combobox', { name: '时段' })).toHaveValue('morning');
  await expect(task.getByRole('combobox', { name: '优先级' })).toHaveValue('normal');
  const goalKey = 'learning-assistant-demo:current-goal';
  const beforeGoal = await page.evaluate((key) => localStorage.getItem(key), goalKey);
  await task.getByRole('checkbox', { name: '设为目标' }).check();
  await expect(page).toHaveURL(/#study-plan$/);
  await expect(task).toBeVisible();
  await expect(morning.locator('[data-plan-item]')).toHaveCount(0);
  expect(await page.evaluate((key) => localStorage.getItem(key), goalKey)).toBe(beforeGoal);
  await task.getByRole('button', { name: '保存安排' }).click();
  await expect(page).toHaveURL(/#study-plan$/);
  await expect(plan.getByRole('status')).toContainText('已设为学习目标');
  const exercise = await choosePlanItem(morning, EXERCISE);
  await exercise.getByRole('combobox', { name: '优先级' }).selectOption('high');
  await exercise.getByLabel('备注（可选）').fill('先看场景 B');
  await exercise.getByRole('button', { name: '保存安排' }).click();
  await expect(morning.locator('.study-plan-item-title')).toHaveText([EXERCISE, TASK]);
  await expect(morning.getByText('高优先级')).toBeVisible();
  await expect(morning.getByText('中优先级')).toBeVisible();
  const duplicate = await choosePlanItem(morning, TASK, '任务');
  await expect(duplicate.getByRole('button', { name: '保存安排' })).toBeDisabled();
  await expect(duplicate.getByText('该日期和时段已有这项安排。')).toBeVisible();
  await duplicate.getByRole('button', { name: '取消', exact: true }).click();

  const title = morning.getByRole('button', { name: `编辑安排 · ${EXERCISE}` });
  await title.click();
  const editor = plan.getByRole('form', { name: '编辑学习安排' });
  await expect(editor.getByLabel('备注（可选）')).toHaveValue('先看场景 B');
  await expect(editor.getByRole('combobox', { name: '优先级' })).toHaveValue('high');
  await editor.getByRole('combobox', { name: '时段' }).selectOption('evening');
  await editor.getByRole('button', { name: '取消', exact: true }).click();
  await expect(title).toBeFocused();
  await expect(evening).toContainText('暂无安排');
  const exerciseRow = morning.locator('[data-plan-item]').filter({
    has: page.getByRole('button', { name: `编辑安排 · ${EXERCISE}` }),
  });
  const exerciseId = await exerciseRow.getAttribute('data-plan-item');
  await exerciseRow.locator('.study-plan-drag-handle').dragTo(evening.getByRole('heading', { name: '晚上' }));
  await expect(morning.locator('.study-plan-item-title')).toHaveText([TASK]);
  await expect(evening).toContainText(EXERCISE);
  await expect(evening.locator('[data-plan-item]')).toHaveAttribute('data-plan-item', exerciseId!);
  await expect(evening).toContainText('先看场景 B');
  const secondExercise = await choosePlanItem(morning, EXERCISE);
  await secondExercise.getByRole('button', { name: '保存安排' }).click();
  await exerciseRow.locator('.study-plan-drag-handle').dragTo(evening.getByRole('heading', { name: '晚上' }));
  await expect(plan.getByRole('alert')).toContainText('同一时段已有这项安排。');
  await expect(morning.locator('.study-plan-item-title')).toHaveText([TASK, EXERCISE]);
  await page.reload();
  await expect(evening).toContainText('高优先级');

  const backToToday = plan.getByRole('link', { name: '返回今日学习', exact: true });
  await backToToday.click();
  await expect(page).toHaveURL(/#today$/);
  await expect(today.locator('.timer-goal')).toContainText(TASK);
  await expect(today.getByTestId('timer-display')).toHaveText('25:00');
  await today.getByRole('button', { name: '▶️ 开始', exact: true }).click();
  await navLink.click();
  const editExercise = evening.getByRole('button', { name: `编辑安排 · ${EXERCISE}` });
  await editExercise.click();
  await expect(editor.getByRole('checkbox', { name: '用作练习参考' })).toHaveCount(0);
  await editor.getByRole('button', { name: '取消', exact: true }).click();
  const eveningMenuTrigger = evening.getByRole('button', { name: `安排操作 · ${EXERCISE}` });
  await eveningMenuTrigger.click();
  const eveningMenu = page.getByRole('menu', { name: '安排操作' });
  const useExercise = eveningMenu.getByRole('menuitemcheckbox', { name: /用作练习参考/ });
  await expect(useExercise).toBeDisabled();
  await expect(useExercise).toContainText('计时中');
  await page.keyboard.press('Escape');
  await backToToday.click();
  await today.getByRole('button', { name: '⏸️ 暂停', exact: true }).click();
  await navLink.click();
  await eveningMenuTrigger.click();
  await expect(useExercise).toBeEnabled();
  await expect(useExercise).toHaveAttribute('aria-checked', 'false');
  await useExercise.click();
  await expect(page).toHaveURL(/#study-plan$/);
  await expect(plan.getByRole('status')).toContainText('已用作练习参考');
  await expect(evening).toContainText('练习参考');
  await eveningMenuTrigger.click();
  await expect(useExercise).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');
  await backToToday.click();
  await expect(today.locator('.timer-goal')).toContainText(EXERCISE);
  await expect(today.locator('.timer-goal')).toContainText('练习参考');
});

test('计时器按安排顺序切换，同一任务的两次安排可分别完成并备份恢复', { tag: '@pr' }, async ({ page, browser }) => {
  await page.goto(DEMO + '#study-plan');
  const plan = page.getByRole('region', { name: '按日学习安排' });
  const date = await plan.getByLabel('安排日期').inputValue();
  const morning = plan.getByRole('region', { name: '上午' });
  const afternoon = plan.getByRole('region', { name: '下午' });
  const evening = plan.getByRole('region', { name: '晚上' });

  const first = await choosePlanItem(morning, TASK, '任务');
  await first.getByRole('checkbox', { name: '设为目标' }).check();
  await first.getByRole('button', { name: '保存安排' }).click();
  const later = await choosePlanItem(evening, TASK, '任务');
  await later.getByRole('combobox', { name: '优先级' }).selectOption('high');
  await later.getByRole('button', { name: '保存安排' }).click();
  const exercise = await choosePlanItem(afternoon, EXERCISE);
  await exercise.getByRole('button', { name: '保存安排' }).click();
  await expect(morning.getByText('当前目标', { exact: true })).toBeVisible();
  await expect(evening.getByText('当前目标', { exact: true })).toHaveCount(0);
  const eveningId = await evening.locator('[data-plan-item]').getAttribute('data-plan-item');
  await plan.getByRole('link', { name: '返回今日学习', exact: true }).click();

  const today = page.getByRole('region', { name: '今日学习', exact: true });
  const current = today.getByRole('group', { name: '当前安排', exact: true });
  const next = today.getByRole('group', { name: '下一条安排', exact: true });
  const mark = current.getByRole('button', { name: '标记完成', exact: true });
  const switchNext = next.getByRole('button', { name: '切换到下一条' });
  const switchPrevious = current.getByRole('button', { name: '切换到上一条' });
  const done = current.getByText('安排已完成', { exact: true });
  const start = today.getByRole('button', { name: '▶️ 开始', exact: true });
  const pause = today.getByRole('button', { name: '⏸️ 暂停', exact: true });
  const timer = today.getByTestId('timer-display');
  await expect(current).toContainText('上午');
  await expect(current).toContainText(TASK);
  await expect(switchPrevious).toHaveCount(0);
  await expect(next).toContainText(EXERCISE);
  await expect(next).toContainText('下午');
  await start.click();
  await expect(switchNext).toBeDisabled();

  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'learning-assistant-demo:study-plan') {
        Storage.prototype.setItem = write;
        throw new Error('模拟存储空间不足');
      }
      write.call(this, key, value);
    };
  });
  await mark.click();
  await expect(today.getByRole('alert')).toContainText('学习安排保存失败');
  await expect(done).toHaveCount(0);
  await mark.click();
  await expect(done).toBeVisible();
  await expect(pause).toBeVisible();
  await current.getByRole('button', { name: '撤销完成' }).click();
  await expect(done).toHaveCount(0);
  await mark.click();
  await pause.click();
  const pausedTime = await timer.textContent();
  await switchNext.click();
  await expect(current).toContainText(EXERCISE);
  await expect(current).toContainText('练习参考');
  await expect(next).toContainText('晚上');
  await expect(next).toContainText(TASK);
  await expect(timer).toHaveText(pausedTime!);
  await expect(start).toBeFocused();

  await mark.click();
  await switchNext.click();
  await expect(current).toContainText('晚上');
  await expect(current).toContainText(TASK);
  await expect(done).toHaveCount(0);
  await expect(next).toHaveCount(0);
  await start.click();
  await expect(switchPrevious).toBeDisabled();
  await pause.click();
  const timeBeforePrevious = await timer.textContent();
  await switchPrevious.click();
  await expect(current).toContainText(EXERCISE);
  await expect(done).toBeVisible();
  await switchPrevious.click();
  await expect(current).toContainText('上午');
  await expect(done).toBeVisible();
  await expect(switchPrevious).toHaveCount(0);
  await expect(timer).toHaveText(timeBeforePrevious!);
  await switchNext.click();
  await expect(current).toContainText('晚上');
  await expect(done).toHaveCount(0);
  await page.reload();
  await expect(current).toContainText('晚上');
  await expect(done).toHaveCount(0);

  await page.goto(DEMO + '#data');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出完整备份' }).click();
  const exportedBackup = await download;
  expect(exportedBackup.suggestedFilename()).toMatch(/^mintry-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const backupFile = await readFile((await exportedBackup.path())!);
  const backup = JSON.parse(backupFile.toString('utf8'));
  expect(backup.format).toBe('learning-assistant-backup');
  expect(backup.version).toBe(11);
  expect(backup.data.currentGoal.goal).toMatchObject({ planItemId: eveningId, label: TASK });
  expect(backup.data.tasks.find((task: { title: string }) => task.title === TASK).completed).toBe(false);
  const context = await browser.newContext();
  try {
    const restored = await context.newPage();
    await restored.goto('/#data');
    await restored.getByLabel('选择备份文件').setInputFiles({
      name: `learning-assistant-backup-${date}.json`, mimeType: 'application/json', buffer: backupFile,
    });
    await expect(restored.getByText('3 项学习安排。')).toBeVisible();
    await Promise.all([restored.waitForEvent('load'), restored.getByRole('button', { name: '确认恢复并刷新' }).click()]);
    await restored.goto('/#history/' + date);
    const restoredPlan = restored.getByRole('region', { name: '当天学习安排' });
    await expect(restoredPlan.getByRole('region', { name: '上午' })).toContainText('安排已完成');
    await expect(restoredPlan.getByRole('region', { name: '下午' })).toContainText('安排已完成');
    await expect(restoredPlan.getByRole('region', { name: '晚上' })).not.toContainText('安排已完成');
  } finally {
    await context.close();
  }
});

test('从当前练习安排记录和追加实践，取消返回计时器', async ({ page }) => {
  await page.goto(DEMO + '#study-plan');
  const plan = page.getByRole('region', { name: '按日学习安排' });
  const date = await plan.getByLabel('安排日期').inputValue();
  const morning = plan.getByRole('region', { name: '上午' });
  const exercise = await choosePlanItem(morning, EXERCISE);
  await exercise.getByRole('checkbox', { name: '用作练习参考' }).check();
  await exercise.getByRole('button', { name: '保存安排' }).click();
  await plan.getByRole('link', { name: '返回今日学习', exact: true }).click();

  const today = page.getByRole('region', { name: '今日学习', exact: true });
  const current = today.getByRole('group', { name: '当前安排', exact: true });
  const record = current.getByRole('button', { name: '记录实践', exact: true });
  const append = current.getByRole('button', { name: '追加实践', exact: true });
  const back = page.getByRole('link', { name: /返回计时器/ });
  const form = page.getByRole('form', { name: '实践记录表单' });
  const note = form.getByLabel('这次做了什么（可选）');
  const detail = page.getByRole('article', { name: EXERCISE, exact: true });
  const firstNote = '比较原资源与场景中的实例大小。';
  const secondNote = '修改源资源，核对已有覆盖值是否保留。';
  await today.getByRole('button', { name: '▶️ 开始', exact: true }).click();
  await record.click();
  await expect(back).toContainText('学习中');
  await expect(form.getByLabel('成果名称', { exact: true })).toHaveValue(EXERCISE);
  await expect(form.getByLabel('实践日期', { exact: true })).toHaveValue(date);
  await note.fill('这条草稿将取消。');
  await back.click();
  await record.click();
  await expect(note).toHaveValue('这条草稿将取消。');
  await form.getByRole('button', { name: '取消', exact: true }).click();
  await expect(page).toHaveURL(/#today$/);
  await expect(record).toBeFocused();
  await expect(today.getByRole('button', { name: '⏸️ 暂停', exact: true })).toBeVisible();

  await record.click();
  await expect(note).toHaveValue('');
  await note.fill(firstNote);
  await form.getByRole('button', { name: '保存实践', exact: true }).click();
  await expect(detail).toContainText('1 次实践');
  await expect(detail).toContainText(firstNote);
  await back.click();
  await expect(current).toContainText(EXERCISE);
  await expect(current.getByRole('button', { name: '标记完成', exact: true })).toBeVisible();
  await append.click();
  await note.fill(secondNote);
  await form.getByRole('button', { name: '保存实践', exact: true }).click();
  await expect(detail).toContainText('2 次实践');
  await expect(detail).toContainText(firstNote);
  await expect(detail).toContainText(secondNote);
});

test('窄屏跨日改期保留原安排、备注和优先级，可从历史回顾查看并备份恢复', async ({ page, browser }) => {
  const originalDate = '2024-02-29';
  const date = '2024-03-01';
  const note = '先比较场景 A 和 B，再改实例覆盖值。';
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto(DEMO + '#today');
  await page.getByRole('button', { name: '页面菜单' }).click();
  await page.getByRole('group', { name: '今日学习子页' }).getByRole('link', { name: '学习安排' }).click();
  const plan = page.getByRole('region', { name: '按日学习安排' });
  await plan.getByLabel('安排日期').fill(originalDate);
  await plan.getByRole('button', { name: '前一天', exact: true }).click();
  await expect(plan.getByLabel('安排日期')).toHaveValue('2024-02-28');
  await plan.getByRole('button', { name: '后一天', exact: true }).click();
  await expect(plan.getByLabel('安排日期')).toHaveValue(originalDate);
  await plan.getByRole('button', { name: '打开日历', exact: true }).click();
  const calendar = page.getByRole('dialog', { name: '选择日期' });
  await expect(calendar).toContainText('2024 年 2 月');
  await calendar.getByRole('button', { name: '2024-02-29', exact: true }).click();
  await expect(calendar).toBeHidden();
  await expect(plan.getByLabel('安排日期')).toHaveValue(originalDate);
  const afternoon = plan.getByRole('region', { name: '下午' });
  const exercise = await choosePlanItem(afternoon, EXERCISE);
  await exercise.getByLabel('备注（可选）').fill(note);
  await exercise.getByRole('combobox', { name: '优先级' }).selectOption('low');
  const save = exercise.getByRole('button', { name: '保存安排' });
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'learning-assistant-demo:study-plan') {
        Storage.prototype.setItem = write;
        throw new Error('模拟存储空间不足');
      }
      write.call(this, key, value);
    };
  });
  await save.click();
  await expect(exercise.getByRole('alert')).toContainText('学习安排保存失败');
  await expect(exercise.getByRole('combobox', { name: '已有练习' })).toHaveValue(EXERCISE);
  await expect(exercise.getByRole('checkbox', { name: '关联当日日志' })).toHaveCount(0);
  await expect(exercise.getByLabel('备注（可选）')).toHaveValue(note);
  await save.click();
  await expect(afternoon).toContainText(EXERCISE);
  const id = await afternoon.locator('[data-plan-item]').getAttribute('data-plan-item');
  const menuTrigger = plan.getByRole('button', { name: `安排操作 · ${EXERCISE}` });
  await menuTrigger.click();
  const menu = page.getByRole('menu', { name: '安排操作' });
  await menu.getByRole('menuitem', { name: '编辑安排' }).click();
  const editor = afternoon.getByRole('form', { name: '编辑学习安排' });
  await editor.getByLabel('日期', { exact: true }).fill(date);
  await editor.getByRole('combobox', { name: '时段' }).selectOption('morning');
  await editor.getByRole('button', { name: '保存安排' }).click();
  await expect(page).toHaveURL(/#study-plan\/2024-03-01$/);
  const morning = plan.getByRole('region', { name: '上午' });
  await expect(morning.locator('[data-plan-item]')).toHaveAttribute('data-plan-item', id!);
  await expect(morning).toContainText(note);
  await expect(morning).toContainText('低优先级');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await plan.getByRole('link', { name: '查看当天回顾' }).click();

  const history = page.getByRole('region', { name: '历史回顾', exact: true });
  const dayPlan = history.getByRole('region', { name: '当天学习安排' });
  const historyPeriod = dayPlan.getByRole('region', { name: '上午' });
  await expect(historyPeriod).toContainText(EXERCISE);
  await expect(historyPeriod).toContainText(note);
  await expect(historyPeriod).toContainText('低优先级');
  await expect(history.getByText('该日期暂无学习记录。')).toBeVisible();
  await expect(history.getByRole('button', { name: date + '，有学习安排' })).toHaveAttribute('aria-pressed', 'true');
  await history.getByLabel('定位学习日期').fill(originalDate);
  await expect(dayPlan).toHaveCount(0);

  await page.goto(DEMO + '#data');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出完整备份' }).click();
  const backupFile = await readFile((await (await download).path())!);
  const backup = JSON.parse(backupFile.toString('utf8'));
  expect(backup.version).toBe(11);
  expect(backup.data.studyPlan).toEqual([expect.objectContaining({
    id, date, note, priority: 'low', period: 'morning',
    target: { type: 'growth-card', id: 'demo-prefab-overrides', label: EXERCISE },
  })]);
  const context = await browser.newContext();
  try {
    const restored = await context.newPage();
    await restored.goto('/#data');
    await restored.getByLabel('选择备份文件').setInputFiles({
      name: '安排备份.json', mimeType: 'application/json', buffer: backupFile,
    });
    await expect(restored.getByText('1 项学习安排。')).toBeVisible();
    await Promise.all([restored.waitForEvent('load'), restored.getByRole('button', { name: '确认恢复并刷新' }).click()]);
    await restored.goto('/#history/' + date);
    const restoredPlan = restored.getByRole('region', { name: '当天学习安排' });
    await expect(restoredPlan).toContainText(EXERCISE);
    await expect(restoredPlan).toContainText(note);
    await expect(restoredPlan).toContainText('低优先级');
  } finally {
    await context.close();
  }

  await page.goto(DEMO + '#study-plan/' + date);
  await menuTrigger.click();
  await expect(menu.getByRole('menuitem', { name: '编辑安排' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menuTrigger).toBeFocused();
  await expect(menu).toBeHidden();
  await menuTrigger.click();
  const remove = menu.getByRole('menuitem', { name: '移除安排' });
  await remove.click();
  const dialog = page.getByRole('dialog', { name: '移除学习安排' });
  await dialog.getByRole('button', { name: '取消' }).click();
  await expect(menuTrigger).toBeFocused();
  await menuTrigger.click();
  await remove.click();
  await dialog.getByRole('button', { name: '移除安排', exact: true }).click();
  await expect(morning).toContainText('暂无安排');
  const addAgain = await choosePlanItem(morning, EXERCISE);
  await expect(addAgain.getByRole('button', { name: '保存安排' })).toBeEnabled();
});

test('旧安排没有备注和优先级时仍可编辑，默认中优先级', async ({ page }) => {
  const date = '2024-02-29';
  await page.goto(DEMO + '#study-plan/' + date);
  await expect(page.getByRole('region', { name: '按日学习安排' })).toBeVisible();
  await page.evaluate(({ date, label }) => {
    localStorage.setItem('learning-assistant-demo:study-plan', JSON.stringify([{
      id: 'saved-before-priority', date, period: 'morning',
      target: { type: 'growth-card', id: 'demo-prefab-overrides', label },
    }]));
  }, { date, label: EXERCISE });
  await page.reload();
  await page.getByRole('button', { name: `编辑安排 · ${EXERCISE}` }).click();
  const editor = page.getByRole('form', { name: '编辑学习安排' });
  await expect(editor.getByRole('combobox', { name: '优先级' })).toHaveValue('normal');
  await expect(editor.getByLabel('备注（可选）')).toHaveValue('');
  await editor.getByRole('button', { name: '保存安排' }).click();
  await expect(page.locator('[data-plan-item]')).toHaveAttribute('data-plan-item', 'saved-before-priority');
});

test('任务安排可关联日志，练习安排只保存卡片，写入失败后可重试', async ({ page }) => {
  const taskName = '从安排新建的场景检查任务';
  const exerciseName = '从安排新建的场景对比练习';
  await page.goto(DEMO + '#study-plan');
  const plan = page.getByRole('region', { name: '按日学习安排' });
  const morning = plan.getByRole('region', { name: '上午' });
  const afternoon = plan.getByRole('region', { name: '下午' });
  const date = await plan.getByLabel('安排日期').inputValue();
  await morning.getByRole('button', { name: '添加安排' }).click();
  const task = morning.getByRole('form', { name: '添加学习安排' });
  await task.getByRole('button', { name: '新建', exact: true }).click();
  await task.getByLabel('任务名称').fill(taskName);
  await task.getByRole('combobox', { name: '所属主题' }).fill('预制体与场景复用');
  await task.getByRole('option', { name: '预制体与场景复用' }).click();
  await task.getByRole('checkbox', { name: '关联当日日志' }).check();
  await task.getByRole('checkbox', { name: '设为目标' }).check();
  const before = await page.evaluate(() => ['tasks', 'study-logs', 'study-plan', 'current-goal'].map((key) =>
    localStorage.getItem('learning-assistant-demo:' + key)));
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'learning-assistant-demo:study-plan') {
        Storage.prototype.setItem = write;
        throw new Error('模拟存储空间不足');
      }
      write.call(this, key, value);
    };
  });
  await task.getByRole('button', { name: '保存安排' }).click();
  await expect(task.getByRole('alert')).toContainText('学习安排保存失败');
  await expect(task.getByLabel('任务名称')).toHaveValue(taskName);
  await expect(task.getByRole('checkbox', { name: '设为目标' })).toBeChecked();
  expect(await page.evaluate(() => ['tasks', 'study-logs', 'study-plan', 'current-goal'].map((key) =>
    localStorage.getItem('learning-assistant-demo:' + key)))).toEqual(before);
  await task.getByRole('button', { name: '保存安排' }).click();
  await expect(morning.getByRole('button', { name: `编辑安排 · ${taskName}` })).toBeVisible();

  await afternoon.getByRole('button', { name: '添加安排' }).click();
  const exercise = afternoon.getByRole('form', { name: '添加学习安排' });
  await exercise.getByRole('group', { name: '安排类型' }).getByRole('button', { name: '练习', exact: true }).click();
  await exercise.getByRole('button', { name: '新建', exact: true }).click();
  await exercise.getByLabel('卡片名称').fill(exerciseName);
  await exercise.getByLabel('卡片说明（可选）').fill('对比两个场景的设置。');
  await exercise.getByLabel('自定义领域').fill('场景测试');
  await expect(exercise.getByRole('checkbox', { name: '关联当日日志' })).toHaveCount(0);
  await exercise.getByRole('button', { name: '保存安排' }).click();
  const exerciseTitle = afternoon.getByRole('button', { name: `编辑安排 · ${exerciseName}` });
  await exerciseTitle.click();
  const editor = afternoon.getByRole('form', { name: '编辑学习安排' });
  await expect(editor.getByRole('checkbox', { name: '关联当日日志' })).toHaveCount(0);
  await editor.getByRole('button', { name: '取消', exact: true }).click();

  const taskMenuTrigger = morning.getByRole('button', { name: `安排操作 · ${taskName}` });
  await taskMenuTrigger.click();
  const taskMenu = page.getByRole('menu', { name: '安排操作' });
  const linkLogItem = taskMenu.getByRole('menuitemcheckbox', { name: /关联当日日志/ });
  await expect(linkLogItem).toHaveAttribute('aria-checked', 'true');
  await linkLogItem.click();
  await expect(plan.getByRole('status')).toContainText('已取消关联当日日志');
  await taskMenuTrigger.click();
  await expect(linkLogItem).toHaveAttribute('aria-checked', 'false');
  await linkLogItem.click();
  await expect(plan.getByRole('status')).toContainText('已关联当日日志');
  await expect(morning).toContainText('已关联日志');

  await plan.getByRole('link', { name: '返回今日学习', exact: true }).click();
  await expect(page.getByRole('region', { name: '关联任务', exact: true }).getByRole('link', { name: taskName })).toBeVisible();
  await page.goto(DEMO + '#study-plan');
  await afternoon.getByRole('button', { name: `安排操作 · ${exerciseName}` }).click();
  await page.getByRole('menuitem', { name: '查看原条目' }).click();
  const card = page.getByRole('article', { name: exerciseName });
  await expect(card.getByRole('heading', { name: exerciseName })).toBeVisible();
  await expect(card.getByText('场景测试', { exact: true })).toBeVisible();
  await expect(card.getByRole('link', { name: new RegExp(date) })).toHaveCount(0);
});
