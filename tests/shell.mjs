import { execFileSync } from 'node:child_process';
export const js = (code) => { const o = execFileSync('gdbus', ['call', '--session', '-d', 'org.gnome.Shell', '-o', '/org/gnome/Shell', '-m', 'org.gnome.Shell.Eval', code]).toString().trim(); if (!o.startsWith('(true')) throw new Error(o); return o.slice(7, -2); };
js(`const {Clutter,GLib}=imports.gi; global.vd=Clutter.get_default_backend().get_default_seat().create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE); 1`);
export const to = (x, y) => js(`global.vd.notify_absolute_motion(imports.gi.GLib.get_monotonic_time(),${x},${y}); 1`);
export const button = (b, down) => js(`global.vd.notify_button(imports.gi.GLib.get_monotonic_time(),${b},${down ? 1 : 0}); 1`);
export const photo = (f) => execFileSync('gdbus', ['call', '--session', '-d', 'org.gnome.Shell.Screenshot', '-o', '/org/gnome/Shell/Screenshot', '-m', 'org.gnome.Shell.Screenshot.Screenshot', 'false', 'false', f]).toString().trim();
