#!/usr/bin/env python3
"""Builds the programs people download: build.py <windows|linux> <electron zip> -> dist/pet-desktop-<version>-<system>.zip / .tar.gz

The Electron zip is the official one from https://github.com/electron/electron/releases, version as in package.json.
Needs Pillow. Works on every system: the Windows program is made without Windows."""
import io, json, os, shutil, struct, subprocess, sys
from PIL import Image

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(HERE)
system, source = sys.argv[1:3]
package = json.load(open("package.json"))
version, name = package["version"], f"pet-desktop-{package['version']}-{system}"
out = f"dist/{name}"


def exe_icon(path, picture):
    """Every icon in the .exe keeps its place, only its picture changes."""
    b = bytearray(open(path, "rb").read())
    u16, u32 = (lambda o: struct.unpack_from("<H", b, o)[0]), (lambda o: struct.unpack_from("<I", b, o)[0])
    pe = u32(60)
    opt = pe + 24
    assert u16(opt) == 0x20B, "not a 64-bit program"
    table = opt + u16(pe + 20)
    sections = [(u32(table + i * 40 + 12), u32(table + i * 40 + 16), u32(table + i * 40 + 20)) for i in range(u16(pe + 6))]
    offset = lambda rva: next(rva - v + q for v, n, q in sections if v <= rva < v + n)
    base = offset(u32(opt + 112 + 16))
    children = lambda o: [(u32(o + 16 + i * 8), u32(o + 20 + i * 8)) for i in range(u16(o + 12) + u16(o + 14))]
    leaf = lambda e: leaf(children(base + (e & 0x7FFFFFFF))[0][1]) if e & 0x80000000 else base + e
    kinds = dict(children(base))
    icons = {k: leaf(e) for k, e in children(base + (kinds[3] & 0x7FFFFFFF))}
    image, changed = Image.open(picture).convert("RGBA"), 0
    for _, e in children(base + (kinds[14] & 0x7FFFFFFF)):
        group = offset(u32(leaf(e)))
        for i in range(u16(group + 4)):
            entry = group + 6 + i * 14
            width, place = b[entry] or 256, icons[u16(entry + 12)]
            at, room = offset(u32(place)), u32(place + 4)
            for colors in (0, 256, 128, 64, 32, 16):
                small, s = image.resize((width, width), Image.LANCZOS), io.BytesIO()
                (small.quantize(colors) if colors else small).save(s, "PNG", optimize=True)
                data = s.getvalue()
                if len(data) <= room:
                    break
            else:
                sys.exit(f"the {width} px icon does not fit")
            b[at:at + room] = data + bytes(room - len(data))
            struct.pack_into("<I", b, place + 4, len(data))
            struct.pack_into("<I", b, entry + 8, len(data))
            changed += 1
    open(path, "wb").write(b)
    print("icons changed:", changed)


shutil.rmtree(out, ignore_errors=True)
os.makedirs(out)
subprocess.run(["unzip", "-q", source, "-d", out], check=True)
assert open(f"{out}/version").read().strip().lstrip("v") == package["devDependencies"]["electron"], "another Electron version than in package.json"
program = "Pet Desktop.exe" if system == "windows" else "pet-desktop"
os.rename(f"{out}/{'electron.exe' if system == 'windows' else 'electron'}", f"{out}/{program}")
if os.path.exists(f"{out}/resources/default_app.asar"):
    os.remove(f"{out}/resources/default_app.asar")
app = f"{out}/resources/app"
shutil.copytree("app", f"{app}/app", ignore=shutil.ignore_patterns("__pycache__", *(["windows.py"] if system == "windows" else [])))
json.dump({k: package[k] for k in ("name", "productName", "version", "description", "author", "license", "main")}, open(f"{app}/package.json", "w"), indent=2)
for f in os.listdir(f"{out}/locales"):
    if f not in ("en-US.pak", "id.pak"):
        os.remove(f"{out}/locales/{f}")
os.rename(f"{out}/LICENSE", f"{out}/LICENSE.electron.txt")
shutil.copy("LICENSE", f"{out}/LICENSE.txt")
shutil.copy("app/CREDITS.txt", out)
if system == "windows":
    exe_icon(f"{out}/{program}", "app/icon.png")
    text = "Start: Pet Desktop.exe\r\nKeep all files of this folder together.\r\n\r\nWindows may say \"Windows protected your PC\", because the program is not signed: More info > Run anyway.\r\nRight-click a pet or the icon next to the clock for the menu.\r\nTo remove it: quit, then delete this folder and %APPDATA%\\pet-desktop.\r\n"
else:
    shutil.copy("tools/install.sh", out)
    text = "Try it: ./pet-desktop\nAdd it to your applications: ./install.sh      Remove it again: ./install.sh remove\n\nPets climb on windows when python3-xlib is installed (sudo apt install python3-xlib).\nIf Ubuntu 24.04 or newer says something about a sandbox, see the README on GitHub.\n"
open(f"{out}/README.txt", "w", newline="").write(f"Pet Desktop {version}\n\n".replace("\n", "\r\n" if system == "windows" else "\n") + text)
packed = f"dist/{name}." + ("zip" if system == "windows" else "tar.gz")
if os.path.exists(packed):
    os.remove(packed)
subprocess.run(["zip", "-q", "-r", "-6", f"{name}.zip", name] if system == "windows" else ["tar", "czf", f"{name}.tar.gz", name], cwd="dist", check=True)
shutil.rmtree(out)
print(packed, round(os.path.getsize(packed) / 1e6), "MB")
