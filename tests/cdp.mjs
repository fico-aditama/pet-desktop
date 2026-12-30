import { writeFileSync } from 'node:fs';
export const connect = async (port, page = 'index.html') => {
  let t; for (let i = 0; i < 60; i++) { try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page' && x.url.includes(page)); if (t) break; } catch {} await new Promise((r) => setTimeout(r, 250)); }
  if (!t) throw new Error('no page');
  const ws = new WebSocket(t.webSocketDebuggerUrl), wait = new Map(), log = []; let n = 0;
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => { const v = JSON.parse(m.data); if (v.id) { wait.get(v.id)(v); wait.delete(v.id); } else if (v.method === 'Runtime.exceptionThrown') log.push('EXC ' + (v.params.exceptionDetails.exception?.description || v.params.exceptionDetails.text)); else if (v.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(v.params.type)) log.push(v.params.type + ' ' + v.params.args.map((a) => a.value || a.description).join(' ').slice(0, 300)); };
  const cmd = (method, params = {}) => new Promise((r) => { wait.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  await cmd('Runtime.enable');
  return { log, cmd, close: () => ws.close(), ev: async (e) => { const r = await cmd('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result.result.value; } };
};
export const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
