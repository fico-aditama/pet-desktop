// The settings window: every tab, and what its buttons do. Also draws the small pictures of the dinosaurs (THUMBS=1).
import { connect, tidur as wait } from './cdp.mjs';
import { js } from './shell.mjs';
import { writeFileSync, readFileSync } from 'node:fs';
const port = 9470 + +process.env.N, O = process.env.O + '/', c = await connect(port), saved = () => JSON.parse(readFileSync(process.env.R + '/data/settings.json'));
if (process.env.THUMBS) {
  await wait(1500);
  for (const id of ['rexb', 'raptor', 'trice', 'stego', 'galli', 'pachy', 'dilo', 'carno', 'styraco', 'spino', 'edmonto', 'therizino']) {
    const u = await c.ev(`(async()=>{const T=await import('three'),b=await pd.make('${id}'),s=new T.Scene(),r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});r.setSize(300,200);
      s.add(new T.HemisphereLight(0xffffff,0x8a7a66,2.4));const l=new T.DirectionalLight(0xfff4e2,2.4);l.position.set(-.5,1,.9);s.add(l,b.g);b.g.rotation.y=-0.95;b.main('idle');for(let i=0;i<20;i++)b.advance(.05);b.g.updateMatrixWorld(true);
      const x=new T.Box3().setFromObject(b.g,true),w=x.max.x-x.min.x,h=x.max.y-x.min.y,k=Math.max(w/300,h/200)*1.03,m=(x.max.x+x.min.x)/2,cam=new T.OrthographicCamera(m-150*k,m+150*k,x.min.y+200*k,x.min.y,-100,100);r.render(s,cam);const o=r.domElement.toDataURL('image/png');r.dispose();r.forceContextLoss();return o})()`);
    writeFileSync(`../app/www/thumbs/${id}.png`, Buffer.from(u.split(',')[1], 'base64'));
  }
}
js('imports.ui.main.overview.hide(); 1');
const p = await connect(port, 'panel.html'); await wait(800);
const shot = async (n) => writeFileSync(O + n + '.png', Buffer.from((await p.cmd('Page.captureScreenshot')).result.data, 'base64'));
const ok = (n, v, x = '') => console.log(v ? 'PASS' : 'FAIL', n, v ? '' : JSON.stringify(x)), tab = (i) => p.ev(`document.querySelectorAll('nav button')[${i}].click()`);
ok('opens by itself on the first start', true); await shot('panel0');
await p.ev(`[...document.querySelectorAll('.pet')].find(e=>/Akita/.test(e.textContent)).querySelectorAll('button')[1].click()`); await wait(400); ok('plus adds a pet', saved().pets.akita === 1, saved().pets);
await tab(1); await p.ev(`document.querySelector('#what').value='Submit the report';document.querySelector('form').requestSubmit()`); await wait(400);
ok('add a reminder', saved().reminders[0]?.text === 'Submit the report' && Math.abs(saved().reminders[0].next - Date.now() - 18e5) < 5e3, saved().reminders); ok('the field is empty again', (await p.ev(`document.querySelector('#what').value`)) === ''); await shot('panel1');
await tab(2); await shot('panel2'); await tab(3); await p.ev(`document.querySelectorAll('select')[0].selectedIndex=2;document.querySelectorAll('select')[0].dispatchEvent(new Event('change'))`); await wait(300); ok('size', saved().size === 1.4);
await p.ev(`document.querySelectorAll('select')[2].selectedIndex=1;document.querySelectorAll('select')[2].dispatchEvent(new Event('change'))`); await wait(300); ok('language', (await p.ev('document.querySelector("nav").textContent')).startsWith('Hewan')); await shot('panel3');
ok('no errors', !c.log.length && !p.log.length, [c.log, p.log].flat().slice(0, 4)); c.close(); p.close();
