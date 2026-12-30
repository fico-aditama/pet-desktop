// On Windows: do the pets show, do clicks go through the empty screen, can a pet and a button be clicked?
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { connect, tidur as wait } from './cdp.mjs';
const electron = createRequire(import.meta.url)('electron'), data = mkdtempSync(join(tmpdir(), 'pets-'));
mkdirSync('tests/out', { recursive: true });
writeFileSync(join(data, 'settings.json'), JSON.stringify({ pets: { cat_1: 1, rexb: 1, siberian_husky: 1 }, lang: 'en' }));
const ps = (code) => execFileSync('powershell', ['-NoProfile', '-Command', code], { encoding: 'utf8' }).trim();
const USER = `Add-Type -Name U -Namespace W -MemberDefinition '[DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); [DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y); [DllImport("user32.dll")] public static extern void mouse_event(uint f,uint x,uint y,uint d,int e); [StructLayout(LayoutKind.Sequential)] public struct P { public int X; public int Y; } [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(P p); [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);'; [void][W.U]::SetProcessDPIAware();`;
const photo = (f) => ps(`${USER} Add-Type -AssemblyName System.Drawing,System.Windows.Forms; $s=[Windows.Forms.SystemInformation]::VirtualScreen; $b=New-Object Drawing.Bitmap $s.Width,$s.Height; [Drawing.Graphics]::FromImage($b).CopyFromScreen(0,0,0,0,$b.Size); $b.Save((Join-Path (Get-Location) 'tests/out/${f}.png'))`);
const click = (x, y) => ps(`${USER} [void][W.U]::SetCursorPos(${Math.round(x)},${Math.round(y)}); Start-Sleep -m 500; [W.U]::mouse_event(2,0,0,0,0); Start-Sleep -m 90; [W.U]::mouse_event(4,0,0,0,0); Start-Sleep -m 300`);
const under = (x, y) => +ps(`${USER} [void][W.U]::SetCursorPos(${Math.round(x)},${Math.round(y)}); Start-Sleep -m 500; $p=New-Object W.U+P; $p.X=${Math.round(x)}; $p.Y=${Math.round(y)}; $i=0; [void][W.U]::GetWindowThreadProcessId([W.U]::WindowFromPoint($p),[ref]$i); $i`);
const app = spawn(electron, ['.', '--remote-debugging-port=9477'], { env: { ...process.env, PET_DATA: data, PET_NO_WATCH: '1' }, stdio: 'inherit' });
let bad = 0;
const check = (n, ok, x = '') => ((bad += !ok), console.log(ok ? 'PASS' : 'FAIL', n, ok ? '' : JSON.stringify(x)));
try {
  const c = await connect(9477), k = 'devicePixelRatio';
  for (let i = 0; i < 100 && !(await c.ev('window.pd&&pd.pets.length>=3')); i++) await wait(300);
  const at = (id) => c.ev(`(()=>{const p=pd.pets.find(q=>q.label==='${id}');return {x:p.x*${k},y:(innerHeight-p.y-p.tall*.4)*${k},m:p.mode,big:p.big}})()`);
  await wait(3000);
  await c.ev(`pd.pets.forEach((p,i)=>{p.ledge=null;p.y=0;p.x=200+i*260;p.go('idle',{time:600});p.clip('idle',{still:true})})`);
  await wait(500);
  photo('1-pets');
  const cat = await at('cat_1');
  check('the empty screen belongs to the windows below', under(cat.x, 200) !== app.pid);
  check('a pet catches the pointer', under(cat.x, cat.y) === app.pid, cat);
  click(cat.x, cat.y);
  check('click a pet: it answers', (await at('cat_1')).m === 'roar', await at('cat_1'));
  await c.ev(`desk.tryReminder({text:'Drink some water',who:'rexb'})`);
  for (let i = 0; i < 60 && !(await c.ev('pd.nag.cracks.length')); i++) await wait(400);
  photo('2-giant');
  check('the giant is here', (await at('rexb')).big > 3, await at('rexb'));
  const b = await c.ev(`(()=>{const r=document.querySelector('[data-how=done]').getBoundingClientRect();return [(r.x+r.width/2)*${k},(r.y+r.height/2)*${k}]})()`);
  click(...b);
  await wait(900);
  check('Done can be clicked', !(await c.ev('!!pd.nag.r')), b);
  photo('3-after');
  check('no errors', !c.log.length, c.log.slice(0, 5));
} catch (e) {
  check('ran to the end', false, e.message);
}
app.kill();
process.exit(bad ? 1 : 0);
