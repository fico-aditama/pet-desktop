// Pictures for the README: pets walk, then a reminder is ignored.
import { connect, tidur as wait } from './cdp.mjs';
import { js, to, photo, button } from './shell.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const c = await connect(9470 + +process.env.N), O = process.cwd() + '/' + process.env.O + '/f/';
mkdirSync(O, { recursive: true });
for (let i = 0; i < 60; i++) { await wait(200); if (await c.ev('window.pd&&pd.pets.length>=6')) break; }
js('imports.ui.main.overview.hide(); 1');
js(`const {St,Clutter}=imports.gi; const M=imports.ui.main; M.messageTray.hide(); M.panel.statusArea.quickSettings?.hide(); const w=new St.Widget({style:'background-gradient-direction:vertical;background-gradient-start:#f6c9a0;background-gradient-end:#7fa8b8;',width:1920,height:1080}); M.layoutManager._backgroundGroup.add_child(w); 1`);
to(1250, 860); await wait(2600);
const put = (k, x, m, g) => c.ev(`(()=>{const p=pd.pets.find(q=>q.label==='${k}');p.ledge=null;p.y=0;p.x=${x};p.face=${g > x ? 1 : -1};p.go('${m}',{time:30,goal:${g}})})()`);
await put('rexb', 250, 'walk', 900); await put('siberian_husky', 1500, 'run', 700); await put('cat_1', 1300, 'run', 500); await put('sheep', 1750, 'walk', 1500);
const list = [], t0 = Date.now();
let asked = false, done = false;
for (let i = 0; Date.now() - t0 < 23000; i++) {
  const t = Date.now() - t0;
  if (!asked && t > 3000) (asked = true), await c.ev(`desk.tryReminder({text:'Send the report before 5!',who:'rexb'})`);
  if (!done && t > 19000) { done = true; const [x, y] = await c.ev(`(()=>{const b=document.querySelector('[data-how=done]').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2+screen.height-innerHeight]})()`); to(x - 6, y); await wait(60); to(x, y); await wait(150); button(1, 1); await wait(60); button(1, 0); }
  photo(O + String(i).padStart(4, '0') + '.png'); list.push(Date.now() - t0);
}
writeFileSync(O + 'list.txt', list.map((t, i) => `file '${String(i).padStart(4, '0')}.png'\nduration ${(((list[i + 1] ?? t + 120) - t) / 1000).toFixed(3)}`).join('\n'));
console.log(list.length, 'pictures', c.log.slice(0, 3)); c.close();
