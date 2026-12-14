# 招商与出租驾驶舱原型（DASH-LEASING）

管理驾驶舱「招商与出租」分页的可点击原型：出租率楼层热力图（5 档着色）、招商漏斗缩略图（6 层转化）、业务员排行前 10、租约到期分布（未来 12 个月）、平均折扣率趋势（超过虚构阈值 12% 标红）、空置时长分布，以及未录入灰格、无签约空态、加载、报错四种运行状态画板。

- 交付形态：可点击静态原型（单文件 HTML）+ 源码 + 交互说明 `docs/interaction-spec.md`
- 数据：全部为内置虚构样例，无后端、无网络请求、无第三方埋点
- 金额：以「分」为整数存储，界面按万元展示；面积单位 ㎡；统计区间 2026-12 至 2027-11

## 技术栈

| 项 | 选型 |
| --- | --- |
| 运行时 | Node.js 22.x（开发与构建），浏览器仅需 Chromium 内核 |
| 框架 | React 18 + TypeScript 5（strict） |
| 组件库 | TDesign React 1.12（Card / Table / Tag / Drawer / Dialog / Alert / Skeleton / Empty / Radio） |
| 构建 | Vite 5 + vite-plugin-singlefile，产物为单文件 HTML |
| 测试 | Vitest（数据与口径单测）+ playwright-core（真实点击与截图，复用本机已装浏览器） |

## 安装与运行

```bash
npm ci            # 首次安装（无网络时无法安装依赖；仓库不含 node_modules）
npm run dev       # 开发服务器，端口与地址以 Vite 终端输出为准
npm run build     # 类型检查 + 构建，产物 dist/index.html
```

构建产物 `dist/index.html` 内联全部 JS/CSS，可直接双击用浏览器打开，不需要本地服务器。构建产物不入库（避免把第三方库产物混进仓库），执行一次 `npm run build` 即可得到。

页面入口：

- `dist/index.html`：主画板（正常态），右上角「原型状态」可切换 正常 / 加载 / 空态 / 报错 / 灰格
- `dist/index.html?view=boards`：四帧状态画板（灰格、空态、报错、加载）
- `dist/index.html?frame=error`：直接以某一状态打开主画板（frame 取值 normal / loading / empty / error / unrecorded）

## 测试与证据

```bash
npm run test:unit   # Vitest：15 个用例，覆盖 5 档归类、12% 阈值、12 个月到期、4 档续约意向、排序与金额口径
npm run test:e2e    # 真实浏览器点击 + 断言 + 截图：34 项检查
npm test            # 单测 + 构建 + 端到端，一次跑全
```

- `npm run test:e2e` 使用 `playwright-core` 驱动本机已安装的 Edge（找不到时依次回退 Chrome、本机缓存的 Chromium），**不下载浏览器、不启动服务器**，直接用 `file://` 打开构建产物。
- 端到端检查把结果分别写入 `docs/checks/ac1-heatmap.log`、`ac2-discount-threshold.log`、`ac3-expiry-drilldown.log`、`ac4-states.log`、`interactions.log`，截图写入 `docs/screens/`。
- 单测与构建日志：`docs/checks/unit-tests.log`、`docs/checks/build.log`、`docs/checks/e2e.log`。

## AC 对照

| AC | 实现 | 复现命令 | 证据 |
| --- | --- | --- | --- |
| 1. 热力图图例 5 档齐全，每档至少 1 个格子 | `src/components/Heatmap.tsx` 固定渲染 5 档图例并统计每档格子数；样例 22 个在册格子覆盖 5 档（4 / 6 / 4 / 5 / 3 格），另有 2 个灰格 | `npm run test:unit`（AC1 组）+ `npm run test:e2e` | `docs/checks/ac1-heatmap.log`、`docs/screens/01-main-dashboard.png`、`02-heatmap-legend.png` |
| 2. 平均折扣率超过 12% 时趋势图对应点标红 | `src/components/DiscountTrend.tsx`：`value > 12` 的圆点加 `.is-over`，填充红 `rgb(227,77,89)`，并带红色阈值参考线与图注 | `npm run test:e2e` | `docs/checks/ac2-discount-threshold.log`、`docs/screens/03-discount-trend.png`（5 个红点：2027-03、04、06、09、10） |
| 3. 点击到期柱子打开到期企业清单，续约意向 4 档 | `src/components/ExpiryChart.tsx` 每根柱子可点击 → `ExpiryDialog` 展示企业名称、面积、到期日、续约意向；面板顶部固定展示高 / 中 / 低 / 未知 4 档计数 | `npm run test:e2e` | `docs/checks/ac3-expiry-drilldown.log`、`docs/screens/04-expiry-drilldown.png` |
| 4. 未录入灰格、无签约数据空态、报错 3 种状态各有一帧画板 | `src/components/StateBoards.tsx` 四帧画板（灰格 / 空态 / 报错 / 加载）；主画板右上角状态切换可实时复现 | `npm run test:e2e` | `docs/checks/ac4-states.log`、`docs/screens/05-state-gray.png`、`06-state-empty.png`、`07-state-error.png`、`08-state-loading.png`、`09-state-boards.png` |

## 目录结构

```text
src/
  App.tsx                 主画板、状态切换、浮层与下钻接线
  components/             Heatmap / Funnel / ExpiryChart / DiscountTrend / VacancyChart / RankTable / RoomDrawer / ExpiryDialog / StateBoards
  data/mock.ts            虚构样例数据（楼层分区、漏斗、到期租约、排行、空置分档）
  lib/metrics.ts          档位归类、阈值判定、漏斗转化、月度聚合、排序与金额格式化
  lib/view.ts             展示层文案与标签主题
  styles.css              页面样式（热力色阶、图表、画板）
tests/unit/               数据与口径单测（Vitest）
scripts/verify.mjs        端到端点击 / 断言 / 截图（playwright-core）
docs/
  checks/                 每次运行生成的检查日志
  screens/                端到端运行生成的截图
  interaction-spec.md     交互说明
```

## 数据与保密

- 全部企业、业务员、面积、金额、折扣均为虚构样例；业务员以代号（北辰、云栖等）表示，企业名称为虚构名称，不含任何真实企业或个人信息。
- 客户名称、真实项目编号、账号与密钥不出现在仓库代码、截图或日志中；配置只从环境变量读取（本原型无任何运行时配置项）。
- 仓库不含 `.env`、密钥、令牌与本机绝对路径；检查日志由脚本生成，路径为仓库相对路径。

## 与后端对接点

原型不请求任何接口，数据集中在 `src/data/mock.ts`。正式联调时替换为指标接口即可，建议对接点：

| 模块 | 建议接口 | 关键字段 |
| --- | --- | --- |
| 热力图 | 楼层 × 分区出租率 | floor、zone、leased_area、total_area、recorded |
| 漏斗 | 六层阶段计数 | stage、count |
| 到期分布 | 未来 12 个月到期聚合 | month、area、enterprises |
| 到期清单 | 按月份下钻 | company、area、expiry_date、renewal_intent（高/中/低/未知） |
| 折扣趋势 | 月度平均折扣率 | month、avg_discount |
| 排行 | 业务员 TOP 10 | sales_id、signed_area、signed_amount_cents、avg_discount |
| 空置分档 | 空置天数分布 | bin、rooms、area |

接口未就绪时按上表字段提供桩数据即可，界面层不需要改动。

## 已知边界

- 原型不使用图表库，热力图、漏斗、柱状图、折线图均为内联 SVG / CSS 绘制，颜色与阈值判定由 `src/lib/metrics.ts` 单测覆盖。
- 排行只展示 10 行，不含分页与导出；下钻清单按当前月份返回全部企业。
- 状态画板里的企业、面积等数值与主画板同源，切换状态不会重新请求数据。
