// Real mouse, real windows: does everything that can be clicked work?
import { connect, tidur as wait } from './cdp.mjs';
import { readFileSync, copyFileSync, mkdirSync } from 'node:fs';
import { js, to, button, photo } from './shell.mjs';
const O = process.cwd() + '/' + process.env.O + '/', PART = process.env.PART;
const c = await connect(9470 + +process.env.N), clicks = () => readFileSync(O + 'clicks.log', 'utf8').split('\n').filter((l) => l.startsWith('KLIK'));
const saved = () => JSON.parse(readFileSync(process.env.R + '/data/settings.json'));
let bad = 0;
const check = (n, ok, x = '') => { bad += !ok; console.log(ok ? 'PASS' : 'FAIL', n, ok ? '' : x); };
const until = async (f, ms = 6000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(150)) if (await f()) return true; return false; };
await until(() => c.ev('window.pd&&pd.pets.length>=3'), 12000);
js('imports.ui.main.overview.hide(); 1'); await wait(1500);
const at = (k) => c.ev(`(()=>{const p=pd.pets.find(q=>q.label==='${k}');return p&&{m:p.mode,x:p.x,y:p.y,t:p.tall,l:p.ledge&&p.ledge.id,b:p.big}})()`);
const lay = (k, x, y, m = 'idle') => c.ev(`(()=>{const p=pd.pets.find(q=>q.label==='${k}');p.ledge=null;p.x=${x};p.y=${y};p.go('${m}',{time:60});if('${m}'==='idle')p.clip('idle',{still:true})})()`);
const press = async (x, y, b = 1) => { to(x, y); await wait(200); button(b, 1); await wait(80); button(b, 0); await wait(300); };
const middle = async (sel) => c.ev(`(()=>{const b=document.querySelector('${sel}').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2+pd.area]})()`);
await c.ev('pd.area=screen.height-innerHeight');
if (PART === 'pets') {
  await lay('cat_1', 200, 0); await lay('rexb', 1300, 0); await lay('siberian_husky', 1000, 0); await wait(400);
  let r = await at('cat_1'); await press(r.x, 1080 - 20); check('click a pixel cat: it answers', (await at('cat_1')).m === 'roar', JSON.stringify(await at('cat_1')));
  const n = clicks().length; await press(500, 700); check('click next to a pet reaches the window below', clicks().length === n + 1);
  await lay('cat_1', 200, 0); await wait(300); to(200, 1062); await wait(200); button(1, 1); for (let i = 1; i <= 10; i++) { to(200 + i * 40, 1062 - i * 60); await wait(25); } await wait(200);
  check('drag a cat', (await at('cat_1')).m === 'held'); button(1, 0); await wait(1700); r = await at('cat_1'); check('it lands on the window', !!r.l && r.y === 560, JSON.stringify(r));
  await c.ev('pd.set.follow="all"'); to(1500, 600); await wait(300); to(1450, 560);
  check('follow the mouse', await until(async () => { const p = await c.ev('({x:pd.pets[0].x,y:pd.pets[0].y,m:pd.pets[0].mode})'); return p.m === 'follow' && Math.hypot(p.x - 1450, 1080 - p.y - 560) < 260; }, 7000), JSON.stringify(await c.ev('pd.pets.map(p=>[p.mode,p.x,p.y])')));
  photo(O + 'follow.png'); await c.ev('pd.set.follow="off"'); check('back to the ground', await until(async () => c.ev('pd.pets.every(p=>p.mode!=="follow"&&(p.ledge||p.y<=0))')));
  await c.ev('pd.state.quiet=true'); check('quiet: everyone sleeps', await until(async () => c.ev('pd.pets.forEach(p=>p.time=Math.min(p.time,0))||pd.pets.every(p=>p.mode==="sleep")'), 9000)); await c.ev('pd.state.quiet=false');
} else {
  // a reminder that is due now, through the real clock
  check('a due reminder starts', await until(() => c.ev('!!pd.nag.r'), 8000)); await wait(2500);
  let [x, y] = await middle('.bubble [data-how=snooze]'); await press(x, y); await wait(300);
  let s = saved(); check('snooze: again in 10 minutes', !(await c.ev('!!pd.nag.r')) && Math.abs(s.reminders[0].next - Date.now() - 6e5) < 9e3, JSON.stringify(s.reminders));
  await c.ev(`desk.tryReminder({text:'Test',who:'cat_1'})`); check('grows into a giant', await until(async () => (await at('cat_1')).b > 5, 14000)); await until(() => c.ev('pd.nag.cracks.length>0'), 9000); photo(O + 'giant.png');
  const g = await at('cat_1'); await press(g.x, 1080 - 120); await wait(900); check('touching the giant calms it', (await at('cat_1')).b < 3 && (await c.ev('!!pd.nag.r')), JSON.stringify(await at('cat_1')));
  [x, y] = await middle('.bubble [data-how=done]'); await press(x, y); check('done: bubble and cracks go', await until(() => c.ev('!pd.nag.r&&!document.querySelector(".bubble,.crack")')));
  await c.ev(`desk.addReminder({text:'<b>x</b>',when:'every',minutes:5,who:''})`); await wait(300); s = saved(); check('add a reminder', s.reminders.length === 2 && s.reminders[1].minutes === 5);
  await c.ev(`desk.remove('reminders','${s.reminders[1].id}')`); await wait(200); check('remove a reminder', saved().reminders.length === 1);
  await wait(300); [x, y] = await middle('#stickers img'); to(x, y); await wait(200); button(1, 1); await wait(80); for (let i = 1; i <= 8; i++) { to(x - i * 20, y + i * 10); await wait(30); } await wait(150); button(1, 0); await wait(400);
  check('move a sticker', Math.abs(saved().stickers[0].x - (x - 160) / 1920) < 0.02, JSON.stringify(saved().stickers)); photo(O + 'sticker.png');
  check('own picture as a pet', (await at('my_photo'))?.t > 80, JSON.stringify(await at('my_photo')));
  await c.ev(`desk.change({pets:{rexb:99,nothing:4},size:5,follow:'x'})`); await wait(400); s = saved(); check('nonsense settings are refused', s.pets.rexb === 30 && !s.pets.nothing && s.size === 1 && s.follow === 'off', JSON.stringify(s));
}
check('no errors', !c.log.length, c.log.slice(0, 4).join('\n')); c.close(); process.exit(bad ? 1 : 0);
