#!/usr/bin/python3
"""Prints the top edges of the open windows as JSON lines, bottom window first.
Only position, size and state are read: never a title or any content.
GNOME on Wayland shows other programs only the windows that run through XWayland."""
import json
import sys
import time

from Xlib import X, display, error

d = display.Display()
root = d.screen().root
A = {n: d.intern_atom(n) for n in (
    "_NET_CLIENT_LIST_STACKING", "_NET_WM_STATE", "_NET_WM_STATE_HIDDEN", "_NET_WM_STATE_FULLSCREEN",
    "_NET_WM_WINDOW_TYPE", "_NET_WM_WINDOW_TYPE_NORMAL", "_NET_WM_WINDOW_TYPE_DIALOG", "_NET_WM_DESKTOP",
    "_NET_CURRENT_DESKTOP", "_GTK_FRAME_EXTENTS", "_NET_FRAME_EXTENTS", "_NET_WM_PID")}
own = int(sys.argv[1]) if len(sys.argv) > 1 else 0


def prop(w, name):
    p = w.get_full_property(A[name], X.AnyPropertyType)
    return list(p.value) if p else []


def scan():
    here = (prop(root, "_NET_CURRENT_DESKTOP") or [0])[0]
    out = []
    for wid in prop(root, "_NET_CLIENT_LIST_STACKING"):
        try:
            w = d.create_resource_object("window", wid)
            if own and prop(w, "_NET_WM_PID") == [own]:
                continue
            state, kind = prop(w, "_NET_WM_STATE"), prop(w, "_NET_WM_WINDOW_TYPE")
            if A["_NET_WM_STATE_HIDDEN"] in state:
                continue
            if kind and not {A["_NET_WM_WINDOW_TYPE_NORMAL"], A["_NET_WM_WINDOW_TYPE_DIALOG"]} & set(kind):
                continue
            desk = (prop(w, "_NET_WM_DESKTOP") or [here])[0]
            if desk not in (here, 0xFFFFFFFF) or w.get_attributes().map_state != X.IsViewable:
                continue
            g, at = w.get_geometry(), w.translate_coords(root, 0, 0)
            x, y, wd, ht = -at.x, -at.y, g.width, g.height
            if (f := prop(w, "_GTK_FRAME_EXTENTS")) and len(f) == 4:  # invisible shadow around the window
                x, y, wd, ht = x + f[0], y + f[2], wd - f[0] - f[1], ht - f[2] - f[3]
            elif (f := prop(w, "_NET_FRAME_EXTENTS")) and len(f) == 4:  # title bar drawn by the desktop
                x, y, wd, ht = x - f[0], y - f[2], wd + f[0] + f[1], ht + f[2] + f[3]
            out.append({"id": wid, "x": x, "y": y, "w": wd, "h": ht, "full": A["_NET_WM_STATE_FULLSCREEN"] in state})
        except (error.BadWindow, error.BadDrawable, error.BadMatch):
            continue  # closed while we were looking
    return out


last = None
while True:
    now = json.dumps(scan())
    if now != last:
        last = now
        print(now, flush=True)
    time.sleep(0.25)
