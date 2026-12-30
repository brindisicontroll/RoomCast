<p align="center"><img src="docs/screenshots/banner-en.png" alt="RoomCast: the same music in every room" width="100%"></p>

<p align="center">
  <a href="../../releases/latest"><img alt="Download for Windows" src="https://img.shields.io/badge/⬇%20Download-Windows-E0AC4C?style=for-the-badge&labelColor=181B21"></a>
  <a href="#server-in-one-command"><img alt="Install the server" src="https://img.shields.io/badge/Server-Raspberry%20Pi%20%2F%20Linux-22262E?style=for-the-badge&labelColor=181B21"></a>
  <a href="https://discord.gg/CVdWTMRxrd"><img alt="Discord community" src="https://img.shields.io/badge/Discord-Community-5865F2?style=for-the-badge&logo=discord&logoColor=white&labelColor=181B21"></a>
  <a href="https://ko-fi.com/brindisicontroll"><img alt="Buy me a coffee" src="https://img.shields.io/badge/%E2%98%95%20Ko--fi-Buy%20me%20a%20coffee-FF5E5B?style=for-the-badge&labelColor=181B21"></a>
</p>

<p align="center">RoomCast is a project by <a href="https://easysolutions.brindisicontroll.eu/roomcast"><b>brindisicontroll × EasySolutions</b></a></p>

<p align="center"><b>English</b> · <a href="README.it.md">Italiano</a></p>

**RoomCast turns the computers and speakers you already own into a synchronized multiroom system.**
Press AirPlay on your iPhone or Mac and the music plays in every room at once. No subscription, no cloud, no account: everything stays on your network.

The server can also play radio (TuneIn), receive audio from an app and, experimentally, over Bluetooth. Radio and its search use the internet.

It is built on the excellent [Snapcast](https://github.com/snapcast/snapcast) and [Shairport Sync](https://github.com/mikebrady/shairport-sync), and adds what was missing: an installer, a friendly desktop app and a web remote.

## What you get

| | |
|---|---|
| 🔎 **Finds the server by itself** | No IP addresses to type |
| 🎚️ **Every room at a glance** | Volume, mute, rename, and a group slider that keeps the balance between rooms |
| 🏠 **Zones** | Group rooms: "Downstairs", "Night" |
| 🎵 **Now playing** | Title, artist and cover art, with a notification on track change |
| ⏱️ **Sync control** | Buffer and per-room delay, to remove echo |
| ⌨️ **Global shortcuts** | `Ctrl+Alt+↑` `↓` `M` `R` |
| 🌍 **Italian and English** | Follows your system language |
| 🔒 **Your choice of access** | Password, or open to your home network |

<p align="center">
  <img src="docs/screenshots/home-en.png" width="49%" alt="Rooms">
  <img src="docs/screenshots/server-en.png" width="49%" alt="Server">
</p>
<p align="center">
  <img src="docs/screenshots/welcome-en.png" width="49%" alt="First run">
  <img src="docs/screenshots/settings-en.png" width="49%" alt="Settings">
</p>

<sub>Screenshots use sample data.</sub>

## How it works

```
 iPhone / Mac ──AirPlay──▶  RoomCast server  ──Snapcast──▶  🔊 Kitchen (Raspberry Pi)
                          (Raspberry Pi, Linux)          ├─▶  🔊 Office (Windows app)
                                   ▲                     └─▶  🔊 Bedroom (Android)
                                   └── control: desktop app or web page
```

## Before you start

1. **Same network:** server, rooms and devices (iPhone, Mac, phone, PC) on the same router, over Wi-Fi or cable.
2. **Same subnet:** addresses must start the same way, for example all `192.168.1.x`. A device on `192.168.2.x` will not find a server on `192.168.1.x`.
3. **Watch out for:** guest networks, repeaters that create a separate network, active VPNs.

A phone shows its address in the Wi-Fi settings, when you tap the network it is on. *AirPlay* is how an iPhone or Mac sends audio to another device.

## If the server is not found

1. Check network and subnet (see above).
2. Turn off VPNs and guest networks, then try again.
3. Open `http://<server-address>:8780` in a browser. If it loads, type that address into the app.
4. If it does not load, check the server is running: `systemctl status roomcast`.
5. With a firewall, keep ports 8780, 1704 and 1705 open on your home network.

More cases in the [troubleshooting guide](docs/en/troubleshooting.md).

## Server in one command

On a Raspberry Pi, Debian or Ubuntu machine:

```bash
curl -fsSL https://roomcast.brindisicontroll.eu/apt/setup.sh | sudo bash
sudo roomcast-setup
```

This adds RoomCast's signed apt repository and installs the `roomcast` package. The setup asks whether to **update automatically** every night; by hand it is `sudo apt update && sudo apt install --only-upgrade roomcast`, and `sudo apt remove roomcast` uninstalls it.

Without apt, from the archive:

```bash
tar -xzf roomcast-server-*.tar.gz    # from the Releases page
cd roomcast-server
sudo ./install.sh
```

If you already run a customised Snapcast, it can keep it and add only RoomCast. Otherwise it asks for the AirPlay name; either way it asks whether to protect the server with a password, then prints the address of the web page. `sudo ./install.sh --uninstall` removes it and restores your previous Snapcast configuration.

| Server platform | Status |
|---|---|
| Debian 13 (x86-64) | ✅ Tested |
| Ubuntu 24.04 | ✅ Tested in a container |
| Raspberry Pi OS | Same script, not tested yet |
| macOS (`install-macos.sh`) | 🧪 Experimental: install tested on macOS 26, never used on a real Mac |
| Windows via WSL2 (`install-windows-wsl.ps1`) | 🧪 Experimental, not tested |

## Rooms

| Device | How |
|---|---|
| **Windows** | RoomCast app: `RoomCast-Setup.exe` from [Releases](../../releases/latest) |
| **Android** | RoomCast app: `RoomCast.apk` from [Releases](../../releases/latest) – speaker and remote |
| **Raspberry Pi / Linux** | one command: `curl -fsSL http://<server>:8780/room.sh \| sudo bash` |

The Windows installer is not code-signed, so SmartScreen may warn you: choose *More info → Run anyway*. During setup the app downloads the official `snapclient` from the Snapcast releases and verifies its checksum.

The app also works with a plain Snapcast server: rooms, volumes and zones are available; power, buffer and AirPlay name need the RoomCast server.

## Security

RoomCast is meant for your **home network**. Do not expose ports 8780, 1704 or 1705 to the internet. The password protects the web page and API over plain HTTP, and the server service runs as root so it can restart Snapcast. Snapcast's audio port has no authentication. For access from outside, use a VPN such as Tailscale or WireGuard.

## Build from source

```bash
./scripts/release.sh 0.1.0    # .NET 8 SDK and makensis
```

## Guides

[All guides](docs/en/README.md): [server](docs/en/server.md) · [Windows app](docs/en/app.md) · [rooms](docs/en/rooms.md) · [usage](docs/en/usage.md) · [troubleshooting](docs/en/troubleshooting.md) · [FAQ](docs/en/faq.md) · [API](docs/en/api.md) · [contributing](CONTRIBUTING.md)

## License

[GPL-3.0](LICENSE). Audio engine: Snapcast. AirPlay: Shairport Sync. See [NOTICE](NOTICE.md).

## ☕ Buy me a coffee

Questions, bugs or ideas? Join the [Discord server](https://discord.gg/CVdWTMRxrd), complete the verification and you will find the RoomCast section.

RoomCast is free. If you find it useful you can [buy me a coffee](https://ko-fi.com/brindisicontroll).
