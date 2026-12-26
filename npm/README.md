# roomcast

Find and control a [RoomCast](https://roomcast.brindisicontroll.eu) multiroom server on your home network: what is playing, rooms, volumes and groups. No dependencies, Node 18+.

*Libreria e comando per controllare un server RoomCast nella rete di casa: brano in riproduzione, stanze, volumi e gruppi.*

## Command line

```bash
npx roomcast find
ROOMCAST_PASSWORD='…' npx roomcast status --server 192.168.1.10
ROOMCAST_PASSWORD='…' npx roomcast volume "Living room" 40 --server 192.168.1.10
```

## Library

```js
import { discover, RoomCast } from 'roomcast';

const [server] = await discover();                    // no password is sent while searching
const home = new RoomCast(server.url, { password: askTheUser() });

const track = await home.track();                     // null when nothing is playing
const rooms = await home.rooms();                     // connected rooms
await home.setVolume('Living room', chosenByUser);    // room id or name
await home.setGroup('Downstairs', ['Living room', 'Kitchen']);

const stop = home.watch(state => render(state), { onError: console.error });
```

Also: `cover()`, `setMuted`, `setLatency`, `renameRoom`, `groups`, `removeGroup`. Errors are `RoomCastError` with a `status` (401: wrong or missing password).

## Notes for integrators

- The API is meant for the **home network**: plain HTTP, do not expose it to the internet.
- The password gives full control of the server: ask the user and store it securely.
- Change volumes only when the user chooses the value.
- It runs in Node (also Electron main process), not in a web page: browsers block these cross-site requests.
- Not using JavaScript? The [HTTP API](https://github.com/brindisicontroll/RoomCast/blob/main/docs/en/api.md) is small.
