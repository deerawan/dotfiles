#!/usr/bin/env node
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

const DEBUG_PORT = Number(process.env.DEVTOOLS_CAPTURE_PORT || 9333);
const RUN_TIMEOUT_MS = Number(process.env.DEVTOOLS_CAPTURE_TIMEOUT_MS || 10 * 60 * 1000);
const LAUNCH_TIMEOUT_MS = 60 * 1000;
const BOX_EDGE_INSET_PX = 3;
const ARROW_TAIL_OFFSET_PX = { x: 150, y: -45 };
const PANEL_TAB_IDS = { network: "tab-network", console: "tab-console" };
const USAGE = `Usage: devtools-capture.js --driver <driver.js> --out <dir> [--panel network|console] [--filter <text>] [--profile <name>] [--window 1500x1250]

The driver exports: async ({ page, context, capture, showPanel, sleep }) => {}
  capture(name)            writes <out>/<name>.png: the page pasted into real Chrome DevTools,
                           and returns { path, bytes, summaryBox, scale } where summaryBox is the
                           CSS-pixel box of the Network status text ("6 / 957 requests"), or null
  showPanel(panel, filter) switches the DevTools panel and types its filter`;

function parseArgs(argv) {
  const args = { panel: "network", filter: "", profile: "default", window: "1500x1250" };
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i]?.replace(/^--/, "");
    if (!key || argv[i + 1] === undefined) throw new Error(USAGE);
    args[key] = argv[i + 1];
  }
  if (!args.driver || !args.out) throw new Error(USAGE);
  if (!PANEL_TAB_IDS[args.panel]) throw new Error(`--panel must be one of ${Object.keys(PANEL_TAB_IDS).join(", ")}`);
  return args;
}

function loadPlaywright() {
  const candidates = [process.env.PLAYWRIGHT_MODULE, process.cwd()];
  try {
    const cli = fs.realpathSync(execFileSync("which", ["playwright-cli"], { encoding: "utf8" }).trim());
    candidates.push(path.dirname(cli));
  } catch {}
  for (const base of candidates.filter(Boolean)) {
    try {
      return require(require.resolve("playwright", { paths: [base] }));
    } catch {}
  }
  throw new Error("playwright not found: install @playwright/cli globally or set PLAYWRIGHT_MODULE");
}

function seedDevtoolsPreferences(profileDir, panel) {
  const prefsFile = path.join(profileDir, "Default", "Preferences");
  fs.mkdirSync(path.dirname(prefsFile), { recursive: true });
  const prefs = fs.existsSync(prefsFile) ? JSON.parse(fs.readFileSync(prefsFile, "utf8")) : {};
  prefs.devtools = prefs.devtools || {};
  prefs.devtools.preferences = {
    ...(prefs.devtools.preferences || {}),
    currentDockState: '"bottom"',
    "panel-selectedTab": JSON.stringify(panel),
  };
  fs.writeFileSync(prefsFile, JSON.stringify(prefs));
}

function openCdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let nextId = 1;
  const pending = new Map();
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  };
  const ready = new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  const send = async (method, params = {}) => {
    await ready;
    const id = nextId++;
    ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve) => pending.set(id, resolve));
  };
  const evaluate = async (expression) => {
    const res = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    return res.result?.result?.value;
  };
  return { send, evaluate, close: () => ws.close() };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function withTimeout(promise, ms, message) {
  return Promise.race([promise, sleep(ms).then(() => { throw new Error(`${message} within ${ms / 1000}s`); })]);
}

async function connectDevtools() {
  for (let attempt = 0; attempt < 40; attempt++) {
    const targets = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`, { signal: AbortSignal.timeout(5000) }).then((r) => r.json()).catch(() => []);
    const devtools = targets.find((target) => target.url.startsWith("devtools://"));
    if (devtools) return openCdp(devtools.webSocketDebuggerUrl);
    await sleep(500);
  }
  throw new Error("DevTools target never appeared; is another Chrome already using port " + DEBUG_PORT + "?");
}

const DEEP_QUERY = `
  function deepAll(root, out = []) {
    for (const el of root.querySelectorAll("*")) {
      out.push(el);
      if (el.shadowRoot) deepAll(el.shadowRoot, out);
    }
    return out;
  }
  function isShown(el) { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }
`;

async function showPanel(devtools, panel, filterText) {
  const tabId = PANEL_TAB_IDS[panel];
  let center = null;
  for (let attempt = 0; attempt < 40 && !center; attempt++) {
    center = await devtools.evaluate(`(() => { ${DEEP_QUERY}
      const tab = deepAll(document).find(el => el.id === "${tabId}" && isShown(el));
      if (!tab) return null;
      const r = tab.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    if (!center) await sleep(500);
  }
  if (!center) throw new Error(`DevTools tab ${tabId} not found`);
  for (const type of ["mousePressed", "mouseReleased"]) {
    await devtools.send("Input.dispatchMouseEvent", { type, x: center.x, y: center.y, button: "left", clickCount: 1 });
  }
  await sleep(800);
  if (!filterText) return;
  const box = await devtools.evaluate(`(() => { ${DEEP_QUERY}
    const label = el => el.getAttribute("placeholder") || el.getAttribute("aria-placeholder") || el.getAttribute("aria-label") || "";
    const box = deepAll(document).find(el => isShown(el) && /filter/i.test(label(el)) && (el.tagName === "INPUT" || el.isContentEditable));
    if (!box) return null;
    box.focus();
    document.execCommand("selectAll");
    return label(box); })()`);
  if (!box) throw new Error(`no visible filter box in the ${panel} panel`);
  await devtools.send("Input.insertText", { text: filterText });
}

function suggestedMark({ box, text }) {
  const [, top, right] = box;
  return `${box.join(",")}:${right + ARROW_TAIL_OFFSET_PX.x},${top + ARROW_TAIL_OFFSET_PX.y}|${text}`;
}

async function networkSummaryBox(devtools) {
  return devtools.evaluate(`(() => { ${DEEP_QUERY}
    const summary = deepAll(document)
      .filter(el => isShown(el) && /^\\d+( \\/ \\d+)? requests?$/.test(el.textContent.trim()))
      .sort((a, b) => a.getBoundingClientRect().width - b.getBoundingClientRect().width)[0];
    if (!summary) return null;
    const r = summary.getBoundingClientRect();
    const bottom = Math.min(r.bottom, window.innerHeight - ${BOX_EDGE_INSET_PX});
    return { box: [r.left - 2, r.top + 2, r.right + 2, bottom].map(Math.round), scale: window.devicePixelRatio, text: summary.textContent.trim() }; })()`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const [width, height] = args.window.split("x").map(Number);
  const outDir = path.resolve(args.out);
  fs.mkdirSync(outDir, { recursive: true });
  const profileDir = path.join(os.homedir(), ".cache", "devtools-capture", args.profile);
  seedDevtoolsPreferences(profileDir, args.panel);

  const { chromium } = loadPlaywright();
  const context = await chromium.launchPersistentContext(profileDir, {
    channel: "chrome",
    headless: false,
    viewport: null,
    args: ["--auto-open-devtools-for-tabs", `--remote-debugging-port=${DEBUG_PORT}`, `--window-size=${width},${height}`, "--window-position=0,0"],
    timeout: LAUNCH_TIMEOUT_MS,
  });
  const page = context.pages()[0] || (await withTimeout(context.newPage(), LAUNCH_TIMEOUT_MS, "Chrome opened no tab"));
  const devtools = await connectDevtools();
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "devtools-capture-"));

  const capture = async (name) => {
    const devtoolsShot = path.join(workDir, `${name}-devtools.png`);
    const pageShot = path.join(workDir, `${name}-page.png`);
    const res = await devtools.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(devtoolsShot, Buffer.from(res.result.data, "base64"));
    await page.screenshot({ path: pageShot });
    const output = path.join(outDir, `${name}.png`);
    execFileSync("python3", [path.join(__dirname, "composite.py"), devtoolsShot, pageShot, output]);
    const bytes = fs.statSync(output).size;
    const summary = await networkSummaryBox(devtools);
    const summaryNote = summary ? ` "${summary.text}" box=${summary.box.join(",")} scale=${summary.scale} mark="${suggestedMark(summary)}"` : "";
    console.log(`captured ${output} (${bytes} bytes)${summaryNote}`);
    return { path: output, bytes, summaryBox: summary?.box ?? null, scale: summary?.scale ?? null };
  };

  try {
    await showPanel(devtools, args.panel, args.filter);
    const driver = require(path.resolve(args.driver));
    await driver({ page, context, capture, sleep, showPanel: (panel, filter) => showPanel(devtools, panel, filter) });
  } finally {
    devtools.close();
    await context.close();
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

setTimeout(() => {
  console.error(`FAILED: run exceeded ${RUN_TIMEOUT_MS / 1000}s; set DEVTOOLS_CAPTURE_TIMEOUT_MS for longer drivers`);
  process.exit(1);
}, RUN_TIMEOUT_MS).unref();

main().catch((error) => {
  console.error("FAILED:", error.message);
  process.exit(1);
});
