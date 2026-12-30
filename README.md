# Pet Desktop

Dinosaurs, cats, dogs and sheep that live on your desktop. They walk along the bottom of the screen, climb on your windows, chase each other and fall asleep when you leave. And they remind you of things. Ignore a reminder and the pet gets bigger, until a giant T. rex is knocking on your screen.

![A small T. rex brings a reminder, is ignored, grows into a giant and cracks the screen](docs/demo.gif)

For Windows and Linux. Free, no account, nothing leaves your computer.

*[Bahasa Indonesia di bawah](#bahasa-indonesia)*

## What they do

- **27 animals**: 12 dinosaurs in 3D and 15 cats, dogs and sheep in pixel art. Mix them, up to 30 at once.
- **Your own pet**: add a picture of your cat, dog or hamster and it waddles along with the others. A PNG with the background removed looks best.
- **Reminders** once, every day, on weekdays or every so many minutes. First a small pet with a speech bubble, then a giant, then cracks in the glass. Press *Done* or *10 more minutes*.
- **Quiet for 1 hour**: for meetings and screen sharing. Everyone sleeps, no sound, reminders wait.
- **Follow the mouse**: one pet, or all of them in a line.
- **Stickers**: pin your own pictures and GIFs anywhere on the screen.
- Click a pet and it answers. Drag it and throw it. Right-click it for the menu.

## Install

Download the newest file from [Releases](../../releases).

**Windows 10 and 11**: unpack the zip and open `Pet Desktop.exe`. The program is not signed, so Windows may say "Windows protected your PC": choose *More info*, then *Run anyway*.

**Linux**: unpack the archive and run `./pet-desktop`, or `./install.sh` to add it to your applications (`./install.sh remove` takes it away again). Pets climb on windows when `python3-xlib` is installed. If Ubuntu 24.04 or newer refuses to start it because of the sandbox, either set up an AppArmor profile for it or start it with `./pet-desktop --no-sandbox`.

| | Windows | Linux (X11) | Linux (Wayland) |
|---|---|---|---|
| Pets, reminders, stickers | yes | yes | yes |
| Follow the mouse | yes | yes | only while the pointer is above an X11 program |
| Climb on windows | no | yes | only on X11 programs |
| Dance when music plays | no | yes | yes |

Three pets use about 13% of one processor core while they walk and 5% while they sleep (measured on a laptop with Ubuntu).

## Run it from the source

```sh
npm install
npm start
npm test
```

`tools/build.py` makes the downloads. `tests/desktop.sh` runs the program in an invisible GNOME desktop and clicks through it; `tests/windows.mjs` does the same on Windows.

| File | |
|---|---|
| `app/main.js` | windows, tray, settings, the clock of the reminders |
| `app/reminders.js` | when a reminder is due |
| `app/www/pets.js` | how the pets move and behave, reminders, stickers |
| `app/www/creature.js`, `flat.js` | 3D animals; pixel art and your own pictures |
| `app/www/panel.js` | the settings window |

## Licence

The code is [MIT](LICENSE). The models, pictures and sounds belong to their authors and keep their own licences (CC BY 4.0 and CC0), all listed in [CREDITS](app/CREDITS.txt). If you share a changed version, keep that file.

The idea of a pet that follows the mouse is as old as Neko; [oneko.js](https://github.com/adryd325/oneko.js) is a lovely version of it for websites.

## Bahasa Indonesia

Dinosaurus, kucing, anjing dan domba yang tinggal di layar kamu. Mereka jalan-jalan, naik ke atas jendela, kejar-kejaran, dan bisa ngingetin apa aja. Kalau dicuekin, hewannya makin gede sampai T. rex raksasa ngetok layar kamu.

- 27 hewan, bisa dicampur sampai 30 sekaligus, atau pakai **foto hewanmu sendiri**
- Pengingat sekali, tiap hari, Senin–Jumat, atau tiap sekian menit
- **Anteng 1 jam** buat meeting dan share screen
- Ikut kursor, tempel stiker atau GIF sendiri

Download di [Releases](../../releases). Windows: ekstrak zip, buka `Pet Desktop.exe` (kalau muncul "Windows protected your PC", pilih *More info* lalu *Run anyway*). Linux: ekstrak, jalankan `./install.sh`.
