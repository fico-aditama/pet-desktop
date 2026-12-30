#!/bin/bash
# Puts Pet Desktop in your applications (no root needed). "install.sh remove" takes it away again, with its settings.
set -e
from="$(cd "$(dirname "$0")" && pwd)"; to="$HOME/.local/opt/pet-desktop"; entry="$HOME/.local/share/applications/pet-desktop.desktop"
pkill -f "^$to/pet-desktop" || true
if [ "$1" = remove ]; then
  rm -rf "$to" "$entry" "$HOME/.config/pet-desktop" "$HOME/.config/autostart/pet-desktop.desktop"; echo "Pet Desktop is removed."; exit
fi
[ "$from" = "$to" ] && { echo "Run this from the folder you unpacked, not from the installed one."; exit 1; }
rm -rf "$to"; mkdir -p "$(dirname "$to")" "$(dirname "$entry")"; cp -r "$from" "$to"
cat > "$entry" <<D
[Desktop Entry]
Type=Application
Name=Pet Desktop
Comment=Pets that live on your desktop
Exec="$to/pet-desktop" --ozone-platform=x11
Icon=$to/resources/app/app/icon.png
Terminal=false
Categories=Amusement;Game;
StartupNotify=false
D
echo "Installed. Open it from your applications: Pet Desktop."
