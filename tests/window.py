# A window at a given place that writes down every click: window.py title x y w h
import os, sys, gi
gi.require_version('Gtk', '3.0')
from gi.repository import Gtk, Gdk
t, x, y, w, h = sys.argv[1], *map(int, sys.argv[2:6])
W = Gtk.Window(title=t); W.set_default_size(w, h); W.move(x, y)
b = Gtk.EventBox(); b.override_background_color(0, Gdk.RGBA(.98, .98, .97, 1)); W.add(b)
note = os.environ.get('NOTE_' + t.split()[0])
l = Gtk.Label(label=note or t); b.add(l)
if note:
    l.set_xalign(0); l.set_yalign(0); l.set_margin_start(28); l.set_margin_top(22); l.set_use_markup(True); l.set_line_wrap(True)
b.add_events(Gdk.EventMask.BUTTON_PRESS_MASK)
b.connect('button-press-event', lambda _, e: print('KLIK', t, int(e.x_root), int(e.y_root), e.button, flush=True))
W.show_all(); Gtk.main()
