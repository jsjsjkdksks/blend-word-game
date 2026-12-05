// screenshot.mjs — takes the game's screenshots through Chrome DevTools
// Protocol. The one-shot --screenshot flag does not work on this Chromium
// build, and its Local Network Access check blocks http://localhost, so this
// script drives a headless Chrome that is already running with
// --remote-debugging-port=9222 and --allow-file-access-from-files, and loads
// the game straight from disk (the game is plain static files with relative
// imports, so file:// renders it exactly):
//
//   /opt/meta-chromium/chrome --headless --no-sandbox --allow-file-access-from-files \
//     --remote-debugging-port=9222 \
//     --hatch-webgl-allowed-domains-file=/var/lib/hatch-browser/rootfs-base/usr/share/hatch/chromium/webgl-allowed-domains.txt \
//     --hatch-webgl-allowed-domains-sha256=<sha256 of that file> \
//     about:blank
//
// Then:
//   node tools/screenshot.mjs            # all three shots from shots.json
//   node tools/screenshot.mjs play       # one shot by name (start|play|end)
//
// Each shot loads ?shot=<name>&seed=1, waits for the game to set
// window.__shotReady, and captures 1280x800 JPEG quality 80 into
// screenshots/ (each file must stay under 256 KiB for the make.fun gate).
// Console errors and failed requests are printed so a broken render cannot
// slip through unnoticed.
import { writeFileSync, readFileSync, mkdirSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const shots = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
const wanted = process.argv[2];
const todo = wanted ? shots.filter((s) => s.query.includes(`shot=${wanted}`)) : shots;
if (!todo.length) {
  console.error(`no shot named ${wanted}; shots are: ${shots.map((s) => s.query.match(/shot=(\w+)/)[1]).join(', ')}`);
  process.exit(1);
}

const list = await (await fetch('http://localhost:9222/json/list')).json();
const page = list.find((t) => t.type === 'page');
if (!page) throw new Error('no page target on :9222 — is Chrome running with --remote-debugging-port=9222?');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = reject;
});
let id = 0;
const pending = new Map();
const consoleErrors = [];
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error)));
    else resolve(msg.result);
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(`exception: ${msg.params.exceptionDetails.text} ${msg.params.exceptionDetails.exception?.description ?? ''}`);
  }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    consoleErrors.push(`console.error: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
  }
  if (msg.method === 'Network.loadingFailed') {
    consoleErrors.push(`request failed: ${msg.params.errorText}`);
  }
};
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, { resolve, reject });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await send('Page.enable');
await send('Runtime.enable');
await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
mkdirSync(join(root, 'screenshots'), { recursive: true });

for (const shot of todo) {
  consoleErrors.length = 0;
  // Fresh player for every shot: no best score carried over from an earlier run.
  await send('Runtime.evaluate', { expression: 'localStorage.clear()' });
  const url = `${pathToFileURL(join(root, 'game', 'index.html')).href}${shot.query}`;
  await send('Page.navigate', { url });
  let ready = false;
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    // send() resolves with the CDP message's result, so the value is at
    // response.result.value (one level, not two).
    const resp = await send('Runtime.evaluate', { expression: 'window.__shotReady === true' });
    if (resp.result?.value === true) {
      ready = true;
      break;
    }
  }
  if (!ready) {
    const resp = await send('Runtime.evaluate', { expression: 'document.getElementById("app")?.innerHTML.slice(0, 200) ?? "no #app"' });
    throw new Error(`shot ${shot.name}: __shotReady never became true; #app = ${resp.result?.value}`);
  }
  await sleep(300); // let the last paint land
  const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
  const file = join(root, 'screenshots', shot.name);
  writeFileSync(file, Buffer.from(data, 'base64'));
  const { size } = statSync(file);
  console.log(`${shot.name}: ${size} bytes${size > 262144 ? ' — OVER the 256 KiB gate!' : ''}`);
  if (consoleErrors.length) console.log(`  console/network problems:\n  - ${consoleErrors.join('\n  - ')}`);
}
ws.close();
console.log('done');
