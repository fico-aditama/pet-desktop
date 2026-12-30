#!/bin/bash
# desktop.sh <script.mjs> [settings.json text]: runs the program in its own invisible GNOME desktop (own home, own bus)
cd "$(dirname "$0")"; export HOME_REAL=$HOME; mkdir -p out; export N=${N:-1}; export O=out/$N; mkdir -p $O; export R=$PWD/$O/rt; rm -rf $R; mkdir -p -m 700 $R/run $R/home $R/data
[ -n "$2" ] && echo "$2" > $R/data/settings.json
export APP="${APP:-$PWD/../dist/dev/pet-desktop --ozone-platform=x11}" S="$1" HOME=$R/home XDG_RUNTIME_DIR=$R/run GSETTINGS_BACKEND=memory GIO_USE_VFS=local GIO_USE_VOLUME_MONITOR=unix NO_AT_BRIDGE=1 PYTHONUSERBASE=$HOME_REAL/.local XDG_CONFIG_HOME=$R/home/.config XDG_CACHE_HOME=$R/home/.cache XDG_DATA_HOME=$R/home/.local/share LANG=${TEST_LANG:-en_US.UTF-8}
[ -n "$PICTURES" ] && mkdir -p $R/data/pictures && cp $PICTURES $R/data/pictures/
unset DISPLAY WAYLAND_DISPLAY XAUTHORITY DBUS_SESSION_BUS_ADDRESS PULSE_SERVER LANGUAGE LC_ALL
timeout ${LIMIT:-90} dbus-run-session -- bash -c '
/usr/bin/python3 fake_systemd.py & Y=$!; sleep .5; gnome-shell --headless --unsafe-mode --wayland-display pet-test$N --virtual-monitor 1920x1080 > $O/shell.log 2>&1 & G=$!
for i in $(seq 40); do sleep .3; D=$(ls -t $XDG_RUNTIME_DIR/.mutter-Xwaylandauth.* 2>/dev/null | head -1); [ -n "$D" ] && [ -S $XDG_RUNTIME_DIR/pet-test$N ] && break; done
sleep 2
export XAUTHORITY=$D DISPLAY=$(grep -oE "display :[0-9]+" $O/shell.log | grep -oE ":[0-9]+" | head -1); [ -z "$DISPLAY" ] && DISPLAY=$(strings $D | grep -E "^[0-9]+$" | head -1 | sed s/^/:/)
export WAYLAND_DISPLAY=pet-test$N
GDK_BACKEND=x11 /usr/bin/python3 window.py "${W1:-One}" ${P1:-300 520 700 400} > $O/clicks.log 2>&1 & P=$!
GDK_BACKEND=x11 /usr/bin/python3 window.py "${W2:-Two}" ${P2:-1150 380 600 350} >> $O/clicks.log 2>&1 & Q=$!
sleep 1; PET_NO_WATCH=1 PET_DATA=$R/data $APP --remote-debugging-port=947$N $FLAGS > $O/app.log 2>&1 & A=$!
timeout ${LIMIT:-70} node $S > $O/result.log 2>&1; kill $A $P $Q; sleep 1; kill $G $Y' > $O/session.log 2>&1
cat $O/result.log; grep -viE "dbus|vaapi|DevTools|gcm|ozone" $O/app.log | head
