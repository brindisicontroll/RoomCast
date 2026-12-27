"""Disegna le icone dell'app (le tre barre del logo) senza librerie.   uso: icons.py CARTELLA"""
import struct, sys, zlib

def png(path, size):
    bars = [(4, 13), (11, 22), (17 + 1, 10)]          # posizione x, altezza, su una griglia di 26
    scale = size * 0.62 / 22
    left = (size - 18 * scale) / 2
    def pixel(x, y):
        for bx, h in bars:
            cx, r = left + (bx - 4 + 2) * scale, 2 * scale
            half = h * scale / 2 - r
            dy = max(abs(y + .5 - size / 2) - half, 0)
            if (x + .5 - cx) ** 2 + dy ** 2 <= r * r:
                return b"\xe0\xac\x4c"
        return b"\x0f\x11\x15"
    raw = b"".join(b"\0" + b"".join(pixel(x, y) for x in range(size)) for y in range(size))
    chunk = lambda k, d: struct.pack(">I", len(d)) + k + d + struct.pack(">I", zlib.crc32(k + d))
    open(path, "wb").write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))

for name, size in (("Icon60@2x", 120), ("Icon60@3x", 180), ("Icon76@2x", 152), ("Icon83@2x", 167)):
    png(f"{sys.argv[1]}/{name}.png", size)
