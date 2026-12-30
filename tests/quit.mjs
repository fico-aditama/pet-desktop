// Closing: with the settings window open, the program ends without an error. HOW=close (the pets' window goes) or HOW=quit (asked to stop).
import { connect, tidur as wait } from './cdp.mjs';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const port = 9470 + +process.env.N, c = await connect(port), p = await connect(port, 'panel.html');
await wait(1500);
const pid = +execSync(`pgrep -f 'remote-debugging-port=${port}' | head -1`).toString(), alive = () => { try { return !/\) Z /.test(readFileSync(`/proc/${pid}/stat`, 'utf8')); } catch { return false; } };
if (process.env.HOW === 'close') c.cmd('Page.close'); else process.kill(pid, 'SIGTERM');
for (let i = 0; i < 30 && alive(); i++) await wait(150);
const log = readFileSync(process.env.O + '/app.log', 'utf8');
console.log(alive() ? 'FAIL' : 'PASS', process.env.HOW, 'the program ends');
console.log(/Uncaught|destroyed/.test(log) ? 'FAIL' : 'PASS', process.env.HOW, 'no error', log.match(/.*(Uncaught|destroyed).*/)?.[0] || '');
process.exit(0);
