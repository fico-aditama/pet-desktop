// Processor use while walking, standing, asleep and hidden; and: are all kinds visible at once?
import { connect, tidur as wait } from './cdp.mjs';
import { js, photo } from './shell.mjs';
import { execSync } from 'node:child_process';
const c = await connect(9470 + +process.env.N), O = process.cwd() + '/' + process.env.O + '/';
for (let i = 0; i < 60; i++) { await wait(200); if (await c.ev(`window.pd&&pd.pets.length>=${process.env.MANY ? 27 : 3}`)) break; }
js('imports.ui.main.overview.hide(); 1'); await wait(2500);
const main = +execSync(`pgrep -f 'remote-debugging-port=947${process.env.N}' | head -1`).toString();
const total = () => execSync(`ps -o pid=,ppid= -e`).toString().trim().split('\n').map((l) => l.trim().split(/\s+/).map(Number)).reduce((s, [p, q]) => (s.has(q) ? s.add(p) : s), new Set([main]));
const used = () => { let n = 0; for (const p of total()) try { const s = execSync(`cat /proc/${p}/stat`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().split(') ')[1].split(' '); n += +s[11] + +s[12]; } catch {} return n; };
const all = (m) => c.ev(`pd.pets.forEach((p,i)=>{p.ledge=null;p.y=0;p.x=60+i*(1800/pd.pets.length);p.go('${m}',{time:60,goal:p.x<960?1800:100})})`);
if (process.env.MANY) { await all('idle'); await wait(1200); photo(O + 'many.png'); console.log('pets', await c.ev('pd.pets.length')); }
for (const m of ['walk', 'idle', 'sleep', 'hidden']) {
  if (m === 'hidden') await c.ev('pd.state.hidden=true'); else { if (m === 'sleep') await c.ev('pd.state.quiet=true'); await all(m); }
  await wait(900); const a = used(); await wait(4000); console.log(m, ((used() - a) / 4).toFixed(1) + '% of one core');
}
console.log(c.log.slice(0, 3)); c.close();
