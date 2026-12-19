import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist', 'index.html');
const REC_DIR = path.join(ROOT, 'docs', 'recordings');
const CHECK_DIR = path.join(ROOT, 'docs', 'checks');
const SCREEN_DIR = path.join(ROOT, 'docs', 'screens');
const VIDEO_NAME = '3236-ac3-expiry-drilldown.webm';
const MONTH = '2027-03';
const EXPECTED_COMPANIES = ['灵犀软件', '远川教育', '石涧环保', '微澜金融'];
const EXPECTED_INTENTS = ['高', '中', '低', '未知'];
const EXPECTED_ROWS = 4;
const EXPECTED_AREA = 1670;
const MIN_DURATION = 8;
const MAX_DURATION = 25;

if (!fs.existsSync(DIST)) {
  console.error('dist/index.html missing - run npm run build first');
  process.exit(1);
}
fs.mkdirSync(REC_DIR, { recursive: true });
fs.mkdirSync(CHECK_DIR, { recursive: true });
fs.mkdirSync(SCREEN_DIR, { recursive: true });

const pageUrl = pathToFileURL(DIST).href;
const lines = [];
const results = [];
const frames = [];

function check(item, ok, expected, actual, evidence) {
  const line = 'AC3 | ' + item + ' | expected: ' + expected + ' | actual: ' + actual + ' | evidence: ' + evidence + ' | ' + (ok ? 'PASS' : 'FAIL');
  lines.push(line);
  results.push({ item, expected, actual, evidence, pass: ok });
  console.log(line);
  return ok;
}

async function launchBrowser() {
  const attempts = [
    { name: 'msedge (headed)', options: { channel: 'msedge', headless: false } },
    { name: 'chrome (headed)', options: { channel: 'chrome', headless: false } },
    { name: 'msedge (headless)', options: { channel: 'msedge', headless: true } },
    { name: 'bundled chromium (headless)', options: { headless: true } },
  ];
  const errors = [];
  for (const attempt of attempts) {
    try {
      const browser = await chromium.launch(attempt.options);
      console.log('browser: ' + attempt.name + ' ' + browser.version());
      return { browser, profile: attempt.name };
    } catch (error) {
      errors.push(attempt.name + ': ' + String(error.message).split('\n')[0]);
    }
  }
  throw new Error('no chromium-family browser available\n' + errors.join('\n'));
}

function ffprobe(file) {
  const raw = execFileSync(
    'ffprobe',
    ['-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries',
      'stream=codec_name,width,height,avg_frame_rate,nb_read_frames,duration:format=duration,size', '-of', 'json', file],
    { encoding: 'utf8' }
  );
  const parsed = JSON.parse(raw);
  const stream = parsed.streams[0];
  const format = parsed.format || {};
  const fpsParts = String(stream.avg_frame_rate || '0/1').split('/');
  const fps = Number(fpsParts[0]) / Number(fpsParts[1] || 1);
  const frames = Number(stream.nb_read_frames);
  // Playwright webm has no stream duration header; fall back to container duration, then frames / fps
  const candidates = [Number(stream.duration), Number(format.duration), frames / fps];
  const duration = candidates.find((value) => Number.isFinite(value) && value > 0) || 0;
  return {
    codec: stream.codec_name,
    width: Number(stream.width),
    height: Number(stream.height),
    frames,
    fps: Math.round(fps * 100) / 100,
    durationSeconds: Math.round(duration * 100) / 100,
    durationSource: Number.isFinite(Number(stream.duration)) && Number(stream.duration) > 0
      ? 'stream.duration'
      : (Number.isFinite(Number(format.duration)) && Number(format.duration) > 0 ? 'format.duration' : 'frames/fps'),
  };
}

async function main() {
  const startedAt = new Date();
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ac3-video-'));
  const { browser, profile } = await launchBrowser();
  const browserVersion = browser.version();
  let context;
  try {
    context = await browser.newContext({
      viewport: { width: 1280, height: 820 },
      deviceScaleFactor: 1,
      recordVideo: { dir: workDir, size: { width: 1280, height: 820 } },
    });
    const page = await context.newPage();
    const consoleErrors = [];
    page.on('pageerror', (error) => consoleErrors.push(String(error)));

    await page.goto(pageUrl);
    await page.waitForSelector('[data-testid="dashboard"]', { timeout: 20000 });
    await page.waitForFunction(() => document.fonts.status === 'loaded');
    await page.waitForTimeout(2000);

    const chart = page.locator('[data-testid="expiry-chart"]');
    for (let step = 0; step < 7; step += 1) {
      await page.mouse.wheel(0, 220);
      await page.waitForTimeout(180);
      const box = await chart.boundingBox();
      if (box && box.y > 120 && box.y + box.height < 800) break;
    }
    await chart.scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);

    const barGroup = page.locator('[data-testid="expiry-bar-' + MONTH + '"]');
    const barCount = await page.locator('[data-testid^="expiry-bar-"]').count();
    const barArea = Number(await barGroup.getAttribute('data-area'));
    const barEnterprises = Number(await barGroup.getAttribute('data-enterprises'));
    check('到期柱状图柱数', barCount === 12, '12', String(barCount), 'docs/screens/02c-expiry-bars.png');
    check('2027-03 柱面面积与柱上企业数', barArea === EXPECTED_AREA && barEnterprises === EXPECTED_ROWS,
      EXPECTED_AREA + ' ㎡ / ' + EXPECTED_ROWS + ' 家', barArea + ' ㎡ / ' + barEnterprises + ' 家', 'data-area / data-enterprises');

    const rectBox = await page.locator('[data-testid="expiry-bar-' + MONTH + '"] rect').boundingBox();
    const targetX = Math.round(rectBox.x + rectBox.width / 2);
    const targetY = Math.round(rectBox.y + rectBox.height / 2);
    await page.mouse.move(targetX, targetY, { steps: 18 });
    await page.waitForTimeout(1200);
    const hoverFill = await page.locator('[data-testid="expiry-bar-' + MONTH + '"] rect')
      .evaluate((node) => getComputedStyle(node).fill);
    await page.mouse.down();
    await page.waitForTimeout(110);
    await page.mouse.up();
    const clickAt = Date.now();

    await page.waitForSelector('[data-testid="expiry-dialog"]', { timeout: 5000 });
    await page.waitForTimeout(900);
    const dialogTitle = (await page.locator('.t-dialog__header').innerText()).replace(/\s+/g, ' ').trim();
    const dialogRows = await page.locator('[data-testid="expiry-table"] tbody tr').count();
    const tableText = await page.locator('[data-testid="expiry-table"]').innerText();
    const rowTexts = [];
    for (let index = 0; index < dialogRows; index += 1) {
      rowTexts.push((await page.locator('[data-testid="expiry-table"] tbody tr').nth(index).innerText()).replace(/\s+/g, ' ').trim());
    }
    const areaSum = rowTexts.reduce((sum, text) => {
      const match = text.match(/\b(\d{2,4})\b/);
      return sum + (match ? Number(match[1]) : 0);
    }, 0);
    const chips = page.locator('[data-testid="intent-chips"] li');
    const chipCount = await chips.count();
    const chipTexts = (await chips.allInnerTexts()).map((text) => text.replace(/\s+/g, ' ').trim());

    check('鼠标悬停柱子出现高亮', hoverFill === 'rgb(61, 127, 214)', 'rgb(61, 127, 214)', hoverFill, 'styles.css .bar-group:hover .bar-rect');
    check('点击柱子弹出生效企业清单', dialogTitle.indexOf(MONTH) >= 0 && dialogTitle.indexOf('到期企业清单') >= 0,
      '标题含 ' + MONTH + ' 到期企业清单', dialogTitle, 'docs/recordings/' + VIDEO_NAME);
    check('清单行数 = 柱上企业数', dialogRows === EXPECTED_ROWS, String(EXPECTED_ROWS), String(dialogRows), 'docs/recordings/' + VIDEO_NAME);
    check('清单企业名称与 v1 数据一致', EXPECTED_COMPANIES.every((name) => tableText.indexOf(name) >= 0),
      EXPECTED_COMPANIES.join('、'), EXPECTED_COMPANIES.filter((name) => tableText.indexOf(name) >= 0).join('、'), 'docs/recordings/' + VIDEO_NAME);
    check('清单面积合计 = 柱面面积', areaSum === EXPECTED_AREA, EXPECTED_AREA + ' ㎡', areaSum + ' ㎡', 'docs/recordings/' + VIDEO_NAME);
    check('续约意向 4 档 chip 齐全', chipCount === 4 && EXPECTED_INTENTS.every((intent) => chipTexts.some((text) => text.indexOf('续约意向 ' + intent) >= 0)),
      '4 档：高/中/低/未知', chipCount + ' 档：' + chipTexts.join(' / '), 'docs/recordings/' + VIDEO_NAME);
    check('清单表格内出现全部 4 档意向标签', EXPECTED_INTENTS.every((intent) => tableText.indexOf(intent) >= 0),
      '高/中/低/未知', EXPECTED_INTENTS.filter((intent) => tableText.indexOf(intent) >= 0).join('、'), 'docs/recordings/' + VIDEO_NAME);

    await page.waitForTimeout(4200);
    const firstRow = page.locator('[data-testid="expiry-table"] tbody tr').first();
    const rowBox = await firstRow.boundingBox();
    await page.mouse.move(rowBox.x + 60, rowBox.y + rowBox.height / 2, { steps: 10 });
    await page.waitForTimeout(1200);

    await page.keyboard.press('Escape');
    await page.waitForTimeout(700);
    const beforeShot = path.join(SCREEN_DIR, '12-ac3-before-click.png');
    await page.screenshot({ path: beforeShot });
    await page.mouse.click(targetX, targetY);
    await page.waitForSelector('[data-testid="expiry-dialog"]');
    await page.waitForTimeout(700);
    const dialogShot = path.join(SCREEN_DIR, '13-ac3-dialog.png');
    await page.screenshot({ path: dialogShot });

    check('录制过程无页面脚本错误', consoleErrors.length === 0, '0', String(consoleErrors.length), 'docs/checks/ac3-recording.log');

    const video = page.video();
    await context.close();
    context = null;
    const rawVideo = await video.path();
    const videoPath = path.join(REC_DIR, VIDEO_NAME);
    fs.copyFileSync(rawVideo, videoPath);
    const stat = fs.statSync(videoPath);
    const probe = ffprobe(videoPath);

    const durationOk = probe.durationSeconds >= MIN_DURATION && probe.durationSeconds <= MAX_DURATION;
    check('录屏时长（秒）', durationOk, MIN_DURATION + '-' + MAX_DURATION, String(probe.durationSeconds), VIDEO_NAME);
    check('录屏分辨率', probe.width === 1280 && probe.height === 820, '1280x820', probe.width + 'x' + probe.height, VIDEO_NAME);
    check('录屏帧数（> 200）', probe.frames > 200, '> 200', String(probe.frames), VIDEO_NAME);
    check('录屏文件字节数（> 100 KB）', stat.size > 100 * 1024, '> 102400', String(stat.size), VIDEO_NAME);

    // before click ~4.1s, dialog is on screen from ~5.3s to ~11.3s of the ~13.5s timeline
    const picks = [0.30, 0.60, 0.72];
    const labels = ['before-click', 'dialog-open', 'intent-chips'];
    for (let index = 0; index < picks.length; index += 1) {
      const at = Math.round(probe.durationSeconds * picks[index] * 100) / 100;
      const name = '14-ac3-video-' + (index + 1) + '-' + labels[index] + '.png';
      const target = path.join(SCREEN_DIR, name);
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(at), '-i', videoPath, '-frames:v', '1', target]);
      frames.push({ file: 'docs/screens/' + name, atSeconds: at });
    }

    const passed = results.every((result) => result.pass);
    const logLines = [
      '# AC3 点击到期柱子打开到期企业清单 · 真实浏览器操作录屏',
      '# record: node scripts/record-ac3.mjs',
      '# executed-at: ' + startedAt.toISOString(),
      '# browser: ' + profile + ' ' + browserVersion + ' (playwright-core, recordVideo native webm)',
      '# artifact: docs/recordings/' + VIDEO_NAME,
      '# viewport: 1280x820 (deviceScaleFactor 1)',
      '',
    ].concat(lines);
    logLines.push('');
    logLines.push('ffprobe | codec | webm/vp8 or vp9 | ' + probe.codec + ' | ' + VIDEO_NAME);
    logLines.push('ffprobe | duration | ' + MIN_DURATION + '-' + MAX_DURATION + ' s | ' + probe.durationSeconds + ' s | ' + VIDEO_NAME);
    logLines.push('ffprobe | resolution | 1280x820 | ' + probe.width + 'x' + probe.height + ' | ' + VIDEO_NAME);
    logLines.push('ffprobe | frames | > 200 | ' + probe.frames + ' | ' + VIDEO_NAME);
    logLines.push('ffprobe | avg_frame_rate | - | ' + probe.fps + ' fps (' + probe.durationSource + ') | ' + VIDEO_NAME);
    logLines.push('ffprobe | size_bytes | > 102400 | ' + stat.size + ' | ' + VIDEO_NAME);
    logLines.push('');
    logLines.push('review-frames | ' + frames.map((frame) => frame.file + ' @ ' + frame.atSeconds + 's').join(' ; '));
    logLines.push('');
    logLines.push('RESULT ' + (passed ? 'PASS' : 'FAIL'));
    logLines.push('');
    fs.writeFileSync(path.join(CHECK_DIR, 'ac3-recording.log'), logLines.join('\n'), 'utf8');

    const json = {
      ac: 'AC3',
      title: '点击到期柱子打开到期企业清单，续约意向含 4 档（录屏）',
      command: 'node scripts/record-ac3.mjs',
      executedAt: startedAt.toISOString(),
      clickAt: new Date(clickAt).toISOString(),
      browser: profile,
      browserVersion,
      viewport: { width: 1280, height: 820 },
      recording: Object.assign({ file: 'docs/recordings/' + VIDEO_NAME, bytes: stat.size }, probe),
      steps: ['wait main board', 'wheel scroll to expiry panel', 'move mouse onto 2027-03 bar', 'real mouse down/up click',
        'dialog opens', 'hold dialog with 4 intent chips', 'move mouse over first row'],
      assertions: results,
      reviewFrames: frames,
      stills: ['docs/screens/12-ac3-before-click.png', 'docs/screens/13-ac3-dialog.png'],
      result: passed ? 'PASS' : 'FAIL',
    };
    fs.writeFileSync(path.join(CHECK_DIR, 'ac3-recording.json'), JSON.stringify(json, null, 2) + '\n', 'utf8');

    console.log('');
    console.log('video: docs/recordings/' + VIDEO_NAME + ' (' + stat.size + ' bytes, ' + probe.durationSeconds + 's, ' + probe.width + 'x' + probe.height + ', ' + probe.frames + ' frames)');
    console.log(results.filter((result) => result.pass).length + '/' + results.length + ' recording checks passed');
    if (!passed) process.exitCode = 1;
  } finally {
    if (context) await context.close().catch(() => {});
    await browser.close();
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
