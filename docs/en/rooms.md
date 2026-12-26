# Adding rooms

Every device that plays audio is a room.

## Windows
Install [the app](app.md).

## Android
Install `RoomCast.apk` from the releases, tap the server it finds, then **Play on this phone** (keeps playing with the screen off). The app never changes the phone's volume. If your phone kills background apps, exclude RoomCast from battery optimisation.

## Raspberry Pi and Linux
```bash
curl -fsSL http://<server>:8780/room.sh | sudo bash
```
Outputs: `snapclient -l`; add `-s <n>` to `SNAPCLIENT_OPTS` in `/etc/default/snapclient`.

## iPhone and Mac
Pick the server in the AirPlay menu. The web page is the remote.

## Echo
Adjust **Server → Per-room delay** for the early or late room only.
