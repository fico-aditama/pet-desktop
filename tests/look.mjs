import { connect, tidur as wait } from './cdp.mjs';
import { js, to, photo } from './shell.mjs';
import { statSync } from 'node:fs';
const c = await connect(9470 + +process.env.N);
for (let i = 0; i < 60; i++) { await wait(200); if (await c.ev('window.pd&&pd.pets.length>=8')) break; }
js('imports.ui.main.overview.hide(); 1'); await wait(3000);
const O = process.cwd() + '/' + process.env.O + '/';
to(1400, 1000); photo(O + 'walk.png');
console.log(await c.ev('JSON.stringify(pd.pets.map(p=>[p.label,p.mode,Math.round(p.x),Math.round(p.y),Math.round(p.tall)]))'));
const say = (who) => c.ev(`pd.nag.start({id:'t',text:'Stand up and drink some water!',who:'${who}',fast:true})`);

await say('cat_1'); await wait(15500); photo(O + 'nag3.png');
await c.ev('pd.nag.stop()'); await wait(800); console.log('log', c.log.slice(0, 6)); c.close();
