#!/usr/bin/env python3
"""Trasmette un brano da questo computer alle stanze RoomCast (server 0.3.8 o più recente).
Esempio per chi implementa la funzione in un player / Example for player developers.

  ROOMCAST_PASSWORD=... python3 cast.py brano.mp3 [server]

Serve ffmpeg per tutto ciò che non è WAV 16 bit stereo. Ctrl+C ferma. / ffmpeg needed except for 16-bit stereo WAV.
"""
import base64, http.client, json, os, socket, subprocess, sys, time, wave
from concurrent.futures import ThreadPoolExecutor

PORT, RATE = 8780, 44100
CHUNK = RATE * 4 // 10                      # 100 ms di PCM 16 bit stereo


def call(host, method, path, body=None, headers=None, timeout=10, **kw):
    pw = os.environ.get("ROOMCAST_PASSWORD")
    auth = {"X-RoomCast-Password": base64.b64encode(pw.encode()).decode()} if pw else {}
    c = http.client.HTTPConnection(host, PORT, timeout=timeout)
    c.request(method, path, body, {**auth, **(headers or {})}, **kw)
    r = c.getresponse()
    data = json.loads(r.read() or b"{}")
    c.close()
    return r.status, data


def action(host, **body):
    return call(host, "POST", "/api/action", json.dumps(body), {"Content-Type": "application/json"})


def hello(host):
    try:
        data = call(host, "GET", "/api/hello", timeout=0.6)[1]
        return (host, data) if "roomcast" in data else None
    except (OSError, ValueError, http.client.HTTPException):
        return None


def find_servers():
    """1. Ricerca: si chiama /api/hello su tutti gli indirizzi della rete locale."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.connect(("192.0.2.1", 9))             # non invia niente: serve a sapere l'indirizzo di questo PC
    base = s.getsockname()[0].rsplit(".", 1)[0]
    s.close()
    with ThreadPoolExecutor(64) as pool:
        return [x for x in pool.map(hello, (f"{base}.{i}" for i in range(1, 255))) if x]


def pcm_blocks(path):
    if path.lower().endswith(".wav"):
        with wave.open(path) as w:
            if (w.getnchannels(), w.getsampwidth(), w.getframerate()) == (2, 2, RATE):
                while block := w.readframes(CHUNK // 4):
                    yield block
                return
    p = subprocess.Popen(["ffmpeg", "-nostdin", "-loglevel", "error", "-i", path, "-vn",
                          "-f", "s16le", "-ar", str(RATE), "-ac", "2", "pipe:1"], stdout=subprocess.PIPE)
    try:
        while block := p.stdout.read(CHUNK):
            yield block
    finally:
        p.kill()


def paced(blocks):
    """2. Al passo della musica, con al massimo 200 ms di anticipo: così pausa e salto sono immediati."""
    start, sent = time.monotonic(), 0
    for block in blocks:
        yield block
        sent += len(block)
        time.sleep(max(0, start + sent / (RATE * 4) - 0.2 - time.monotonic()))


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    track = sys.argv[1]
    if len(sys.argv) > 2:
        host = sys.argv[2]
    else:
        found = find_servers()
        if not found:
            sys.exit("Nessun server trovato: scrivi l'indirizzo come secondo argomento.")
        host = found[0][0]                  # in un player: elenco tra cui scegliere (found)
    info = hello(host)
    if not info or not info[1].get("cast"):
        sys.exit("Questo server non accetta audio da un'app (serve RoomCast 0.3.8).")

    # 3. Titolo prima del flusso
    status, data = action(host, action="castInfo", title=os.path.basename(track), position=0)
    if status != 200:
        sys.exit(data.get("error", status))

    # 4. Il flusso: una sola richiesta, aperta finché suona
    print(f"Trasmetto a {info[1]['host']} ({host}). Ctrl+C per fermare.")
    try:
        status, data = call(host, "POST", f"/api/cast?format=s16le&rate={RATE}&channels=2", paced(pcm_blocks(track)),
                            {"Content-Type": "application/octet-stream"}, timeout=60, encode_chunked=True)
    except KeyboardInterrupt:
        action(host, action="castStop")
        return
    except OSError:                         # il server ha chiuso mentre si scriveva: come un 409
        sys.exit("Trasmissione fermata dal server.")
    print("Finito." if status == 200 else f"{status}: {data.get('error')}")


if __name__ == "__main__":
    main()
