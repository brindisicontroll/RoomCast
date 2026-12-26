# Adding rooms

Every device that plays audio is a room.

- **Windows** – install [the app](app.md).
- **Raspberry Pi / Linux** – `sudo apt install snapclient`. To set the server, put `SNAPCLIENT_OPTS="--host 192.168.1.10"` in `/etc/default/snapclient` and restart it. List outputs with `snapclient -l`, pick with `-s <n>`.
- **Android** – [Snapdroid](https://github.com/snapcast/snapdroid) as the speaker; the web page (*Add to Home screen*) as the remote.
- **iPhone / Mac** – the source: pick the server in the AirPlay menu.

## Echo
If one room is early or late (common with Bluetooth speakers and TVs), adjust **Server → Per-room delay** for that room only.
