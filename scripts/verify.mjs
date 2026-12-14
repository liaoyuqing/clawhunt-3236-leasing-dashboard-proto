import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist', 'index.html');
const SCREENS = path.join(ROOT, 'docs', 'screens');
const CHECKS = path.join(ROOT, 'docs', 'checks');
const DISCOUNT_THRESHOLD = 12;

if (!fs.existsSync(DIST)) {
  console.error('dist/index.html missing - run "npm run build" first');
  process.exit(1);
}
fs.mkdirSync(SCREENS, { recursive: true });
fs.mkdirSync(CHECKS, { recursive: true });

const pageUrl = pathToFileURL(DIST).href;
const logs = { ac1: [], ac2: [], ac3: [], ac4: [], extra: [] };
const failures = [];
let passCount = 0;

function check(ac, label, ok, detail) {
  const line = (ok ? 'PASS ' : 'FAIL ') + label + (detail ? ' | ' + detail : '');
  logs[ac].push(line);
  if (ok) passCount += 1;
  else failures.push(ac + ' ' + label + (detail ? ' | ' + detail : ''));
  console.log('[' + ac + '] ' + line);
}

async function launchBrowser() {
  const attempts = [
    { name: 'msedge', options: { channel: 'msedge' } },
    { name: 'chrome', options: { channel: 'chrome' } },
    { name: 'bundled chromium', options: {} },
  ];
  const errors = [];
  for (const attempt of attempts) {
    try {
      const browser = await chromium.launch({ headless: true, ...attempt.options });
      console.log('browser: ' + attempt.name + ' ' + browser.version());
      return browser;
    } catch (error) {
      errors.push(attempt.name + ': ' + String(error.message).split('\n')[0]);
    }
  }
  throw new Error('no chromium-family browser available\n' + errors.join('\n'));
}

async function openPage(browser, query) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 980 }, deviceScaleFactor: 2 });
  await page.goto(pageUrl + (query || ''));
  await page.waitForSelector('[data-testid="dashboard"]', { timeout: 20000 });
  await page.waitForFunction(() => document.fonts.status === 'loaded');
  await page.waitForTimeout(300);
  return page;
}

async function shot(page, name, options) {
  const target = path.join(SCREENS, name);
  await page.screenshot({ path: target, ...(options || {}) });
  return 'docs/screens/' + name;
}

async function shotEl(locator, name) {
  await locator.screenshot({ path: path.join(SCREENS, name) });
  return 'docs/screens/' + name;
}

function writeLog(ac, file, title) {
  const header = [
    '# ' + title,
    '# command: npm run test:e2e   (node scripts/verify.mjs)',
    '# node: ' + process.version,
    '# artifact: dist/index.html (single-file build of the React prototype)',
    '# executed-at: ' + new Date().toISOString(),
    ''
  ];
  fs.writeFileSync(path.join(CHECKS, file), header.concat(logs[ac], ['', 'summary: ' + logs[ac].length + ' checks, ' + logs[ac].filter((l) => l.startsWith('FAIL')).length + ' failed', '']).join('\n'), 'utf8');
}

async function main() {
  const browser = await launchBrowser();
  const artifacts = [];

  // ---------- main board ----------
  let page = await openPage(browser, '');
  artifacts.push(await shot(page, '01-main-dashboard.png', { fullPage: true }));

  // ---------- AC1 heatmap legend ----------
  const legend = page.locator('[data-testid^="legend-tier-"]');
  const legendCount = await legend.count();
  check('ac1', '图例 5 档齐全', legendCount === 5, 'legend items = ' + legendCount);
  const legendLabels = await legend.allInnerTexts();
  const expectedLabels = ['低于 60%', '60%-75%', '75%-85%', '85%-95%', '高于 95%'];
  const labelsOk = expectedLabels.every((label) => legendLabels.some((text) => text.indexOf(label) >= 0));
  check('ac1', '五档区间文案与需求一致', labelsOk, legendLabels.map((t) => t.replace(/\s+/g, ' ')).join(' / '));

  const tierCounts = {};
  for (let tier = 1; tier <= 5; tier += 1) {
    tierCounts[tier] = await page.locator('.cell[data-tier="' + tier + '"]').count();
    check('ac1', '档位 ' + tier + ' 至少 1 个格子', tierCounts[tier] >= 1, 'cells = ' + tierCounts[tier]);
  }
  const unrecordedCells = await page.locator('.cell[data-recorded="false"]').count();
  const totalCells = await page.locator('.cell').count();
  check('ac1', '格子总数 = 24（6 层 x 4 分区）', totalCells === 24, 'cells = ' + totalCells + ', unrecorded = ' + unrecordedCells);
  const sum = tierCounts[1] + tierCounts[2] + tierCounts[3] + tierCounts[4] + tierCounts[5];
  check('ac1', '样例数据覆盖全部 5 档且合计一致', sum + unrecordedCells === totalCells, 'tier sum = ' + sum);
  artifacts.push(await shotEl(page.locator('[data-testid="heatmap"]'), '02-heatmap-legend.png'));
  artifacts.push(await shotEl(page.locator('[data-testid="funnel"]'), '02b-funnel.png'));
  artifacts.push(await shotEl(page.locator('[data-testid="expiry-chart"]'), '02c-expiry-bars.png'));
  artifacts.push(await shotEl(page.locator('[data-testid="vacancy-chart"]'), '02d-vacancy.png'));

  // ---------- AC2 discount threshold ----------
  const points = page.locator('[data-testid^="trend-point-"]');
  const pointCount = await points.count();
  const values = [];
  for (let i = 0; i < pointCount; i += 1) values.push(Number(await points.nth(i).getAttribute('data-value')));
  const expectedOver = values.filter((value) => value > DISCOUNT_THRESHOLD).length;
  const redDots = page.locator('.trend-dot.is-over');
  const redCount = await redDots.count();
  check('ac2', '趋势图 12 个月数据点', pointCount === 12, 'points = ' + pointCount);
  check('ac2', '超 12% 的数据点数量与数据一致', redCount === expectedOver, 'expected = ' + expectedOver + ', red = ' + redCount);
  const redColor = await redDots.first().evaluate((node) => getComputedStyle(node).fill);
  check('ac2', '超阈值数据点为红色', redColor === 'rgb(227, 77, 89)', 'fill = ' + redColor);
  const normalDotColor = await page.locator('.trend-dot:not(.is-over)').first().evaluate((node) => getComputedStyle(node).stroke);
  check('ac2', '未超阈值数据点保持常规描边', normalDotColor !== redColor, 'stroke = ' + normalDotColor);
  const flaggedMonths = [];
  for (let i = 0; i < pointCount; i += 1) {
    if (await points.nth(i).getAttribute('data-over') === 'true') flaggedMonths.push(await points.nth(i).getAttribute('data-month'));
  }
  check('ac2', '标红月份可枚举', flaggedMonths.length === expectedOver, flaggedMonths.join('、'));
  const thresholdVisible = await page.locator('[data-testid="threshold-line"]').count();
  check('ac2', '阈值参考线渲染', thresholdVisible === 1, 'threshold line = ' + thresholdVisible);
  const caption = await page.locator('[data-testid="trend-caption"]').innerText();
  check('ac2', '图注写明高于阈值月份', flaggedMonths.every((month) => caption.indexOf(month) >= 0), caption.replace(/\s+/g, ' ').slice(0, 120));
  artifacts.push(await shotEl(page.locator('[data-testid="discount-trend"]'), '03-discount-trend.png'));
  artifacts.push(await shot(page, '03b-dashboard-discount-panel.png', { fullPage: true }));

  // ---------- AC3 expiry drilldown ----------
  const bar = page.locator('[data-testid="expiry-bar-2027-03"]');
  check('ac3', '到期柱状图 12 根', (await page.locator('[data-testid^="expiry-bar-"]').count()) === 12, 'bars = 12');
  await bar.click();
  await page.waitForSelector('[data-testid="expiry-dialog"]', { timeout: 5000 });
  await page.waitForTimeout(650);
  const dialogRows = await page.locator('[data-testid="expiry-table"] tbody tr').count();
  const barEnterprises = Number(await bar.getAttribute('data-enterprises'));
  check('ac3', '点击柱子打开到期企业清单', dialogRows > 0, 'rows = ' + dialogRows + ', bar enterprises = ' + barEnterprises);
  check('ac3', '清单企业数与柱子一致', dialogRows === barEnterprises, 'rows = ' + dialogRows);
  const chips = page.locator('[data-testid="intent-chips"] li');
  const chipCount = await chips.count();
  check('ac3', '续约意向 4 档齐全', chipCount === 4, 'chips = ' + chipCount);
  const chipTexts = (await chips.allInnerTexts()).map((text) => text.replace(/\s+/g, ' ').trim());
  const intents = ['高', '中', '低', '未知'];
  check('ac3', '四档文案为 高/中/低/未知', intents.every((intent) => chipTexts.some((text) => text.indexOf('续约意向 ' + intent) >= 0)), chipTexts.join(' / '));
  const tableText = await page.locator('[data-testid="expiry-table"]').innerText();
  check('ac3', '清单含企业名称、面积、到期日、续约意向列', ['企业名称', '面积', '到期日', '续约意向'].every((col) => tableText.indexOf(col) >= 0), 'columns ok');
  check('ac3', '清单内出现全部 4 档意向标签', intents.every((intent) => tableText.indexOf(intent) >= 0), 'intent tags ok');
  artifacts.push(await shot(page, '04-expiry-drilldown.png', { fullPage: true }));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // ---------- AC4 states ----------
  await page.locator('[data-testid="frame-unrecorded"]').click();
  await page.waitForTimeout(250);
  const bannerText = await page.locator('[data-testid="unrecorded-banner"]').innerText();
  check('ac4', '灰格画板出现未录入提示', bannerText.indexOf('F5') >= 0 && bannerText.indexOf('未录入') >= 0, bannerText.replace(/\s+/g, ' ').slice(0, 90));
  const grayCells = page.locator('.cell[data-recorded="false"]');
  const grayCount = await grayCells.count();
  check('ac4', 'F5 整层 4 个分区为灰格（含默认 2 格，共 6 格）', grayCount === 6, 'gray cells = ' + grayCount);
  const grayCell = page.locator('[data-testid="cell-F5-A"]');
  const grayText = (await grayCell.innerText()).replace(/\s+/g, ' ').trim();
  const grayFill = await grayCell.evaluate((node) => getComputedStyle(node).backgroundColor);
  check('ac4', '灰格标注「未录入」', grayText.indexOf('未录入') >= 0, grayText);
  check('ac4', '灰格为灰色填充', grayFill === 'rgb(236, 239, 242)', 'background = ' + grayFill);
  artifacts.push(await shot(page, '05-state-gray.png'));

  await page.locator('[data-testid="frame-empty"]').click();
  await page.waitForSelector('[data-testid="empty-state"]');
  const emptyText = await page.locator('[data-testid="empty-state"]').innerText();
  check('ac4', '空态画板出现「暂无签约数据」', emptyText.indexOf('暂无签约数据') >= 0, emptyText.replace(/\s+/g, ' ').slice(0, 80));
  artifacts.push(await shot(page, '06-state-empty.png'));

  await page.locator('[data-testid="frame-error"]').click();
  await page.waitForSelector('[data-testid="error-state"]');
  const errorText = await page.locator('[data-testid="error-state"]').innerText();
  check('ac4', '报错画板含错误码与重试入口', errorText.indexOf('LB-5031') >= 0 && errorText.indexOf('重新加载') >= 0, errorText.replace(/\s+/g, ' ').slice(0, 80));
  artifacts.push(await shot(page, '07-state-error.png'));
  await page.locator('[data-testid="error-state"]').getByText('重新加载').click();
  await page.waitForSelector('[data-testid="heatmap"]');
  check('ac4', '报错态重试后恢复主画板', (await page.locator('[data-testid="heatmap"]').count()) > 0, 'heatmap restored');

  await page.locator('[data-testid="frame-loading"]').click();
  await page.waitForSelector('[data-testid="loading-state"]');
  const loadingBusy = await page.locator('[data-testid="loading-state"]').getAttribute('aria-busy');
  check('ac4', '加载画板带 aria-busy 与骨架', loadingBusy === 'true', 'aria-busy = ' + loadingBusy);
  artifacts.push(await shot(page, '08-state-loading.png'));
  await page.locator('[data-testid="frame-normal"]').click();
  await page.waitForTimeout(200);

  // ---------- boards ----------
  await page.goto(pageUrl + '?view=boards');
  await page.waitForSelector('[data-testid="state-boards"]');
  await page.waitForTimeout(400);
  artifacts.push(await shot(page, '09-state-boards.png', { fullPage: true }));
  for (const id of ['gray', 'empty', 'error', 'loading']) {
    const board = page.locator('[data-testid="artboard-' + id + '"]');
    artifacts.push(await shotEl(board, '09-' + id + '-board.png'));
  }

  // ---------- extra interactions ----------
  page = await openPage(browser, '');
  await page.locator('[data-testid="cell-F3-C"]').click();
  await page.waitForSelector('[data-testid="room-drawer"]');
  await page.waitForTimeout(650);
  const drawerText = await page.locator('[data-testid="room-drawer"]').innerText();
  const drawerHeader = await page.locator('.t-drawer__header').innerText();
  check('extra', '点击热力图格子弹出房源浮层', drawerHeader.indexOf('F3 分区C') >= 0 && drawerText.indexOf('房间号') >= 0, (drawerHeader + ' | ' + drawerText.replace(/\s+/g, ' ')).slice(0, 90));
  artifacts.push(await shot(page, '10-heatmap-popover.png'));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  const firstRow = () => page.locator('[data-testid="rank-widget"] tbody tr').first().innerText();
  const before = (await firstRow()).replace(/\s+/g, ' ');
  await page.getByText('平均折扣率', { exact: true }).click();
  await page.waitForTimeout(250);
  const afterKey = (await firstRow()).replace(/\s+/g, ' ');
  check('extra', '排行切换排序维度后首行变化', before !== afterKey, before.slice(0, 40) + ' -> ' + afterKey.slice(0, 40));
  await page.getByText('升序', { exact: true }).click();
  await page.waitForTimeout(250);
  const afterDir = (await firstRow()).replace(/\s+/g, ' ');
  check('extra', '升序/降序切换生效', afterDir !== afterKey, afterKey.slice(0, 40) + ' -> ' + afterDir.slice(0, 40));
  artifacts.push(await shot(page, '11-rank-sort.png', { fullPage: true }));

  // ---------- logs ----------
  writeLog('ac1', 'ac1-heatmap.log', 'AC1 热力图图例 5 档齐全，每档至少 1 个格子');
  writeLog('ac2', 'ac2-discount-threshold.log', 'AC2 平均折扣率超过 12% 时趋势图对应点标红');
  writeLog('ac3', 'ac3-expiry-drilldown.log', 'AC3 点击到期柱子打开企业清单，续约意向 4 档');
  writeLog('ac4', 'ac4-states.log', 'AC4 未录入灰格 / 无签约空态 / 报错 三种状态画板（含加载态）');
  writeLog('extra', 'interactions.log', '交互说明对应自测：热力图浮层、到期下钻、排行排序');
  fs.writeFileSync(path.join(CHECKS, 'screenshots.log'), ['# 截图清单', ...artifacts.map((item) => 'artifact ' + item), ''].join('\n'), 'utf8');

  await browser.close();
  const total = passCount + failures.length;
  console.log('\n' + passCount + '/' + total + ' checks passed');
  if (failures.length > 0) {
    console.log('failures:\n' + failures.join('\n'));
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
