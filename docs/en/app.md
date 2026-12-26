# The Windows app

Windows 10/11, 64-bit. Controls every room and turns the PC into a speaker.

## Install
Run `RoomCast-Setup.exe` from the releases page. It is not code-signed: if SmartScreen appears choose *More info → Run anyway*. No administrator rights needed. During installation it downloads the official `snapclient` (internet required) and verifies its checksum.

## First run
The app searches your network. Press **Connect** and type the password if asked (stored encrypted for your Windows user). If nothing is found, enter the address manually.

## Screens
**Rooms** (now playing, zones, volumes, rename), **Server** (restart, stop, start, buffer, AirPlay name, per-room delay), **Settings** (autostart, tray, notifications, language, updates, change server), bottom bar (this PC's volume and output).

## Global shortcuts
`Ctrl+Alt+↑/↓` volume, `Ctrl+Alt+M` mute, `Ctrl+Alt+R` show window.

## Plain Snapcast server
Rooms, volumes and zones work. After installing RoomCast on it, use **Server → Connect RoomCast**.

## Update and uninstall
A newer installer offers **Update**. Uninstall from *Windows Settings → Apps*. Flag: `--tray`.

## Linux (experimental)
The Linux package builds but has not been tried on a desktop yet. It needs `snapclient`; no global shortcuts or autostart.
