# org.freedesktop.systemd1 tiruan untuk bus sesi tes: semua StartUnit dianggap berhasil
from gi.repository import Gio, GLib
X = '''<node><interface name="org.freedesktop.systemd1.Manager">
<method name="StartUnit"><arg type="s" direction="in"/><arg type="s" direction="in"/><arg type="o" direction="out"/></method>
<method name="StopUnit"><arg type="s" direction="in"/><arg type="s" direction="in"/><arg type="o" direction="out"/></method>
<signal name="JobRemoved"><arg type="u"/><arg type="o"/><arg type="s"/><arg type="s"/></signal></interface></node>'''
n = 0
def call(c, sender, path, iface, m, args, inv):
    global n; n += 1; job = f'/org/freedesktop/systemd1/job/{n}'; unit = args.unpack()[0]
    inv.return_value(GLib.Variant('(o)', (job,)))
    GLib.timeout_add(50, lambda: c.emit_signal(None, path, iface, 'JobRemoved', GLib.Variant('(uoss)', (n, job, unit, 'done'))) and False)
c = Gio.bus_get_sync(Gio.BusType.SESSION)
c.register_object('/org/freedesktop/systemd1', Gio.DBusNodeInfo.new_for_xml(X).interfaces[0], call, None, None)
Gio.bus_own_name_on_connection(c, 'org.freedesktop.systemd1', 0, None, None)
GLib.MainLoop().run()
