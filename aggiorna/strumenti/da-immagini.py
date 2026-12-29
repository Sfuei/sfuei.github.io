import sys, zlib, struct
import numpy as np
from PIL import Image
def cells(path, cell=4):
    im = np.asarray(Image.open(path).convert('L'))
    assert im.shape == (768, 1024), im.shape
    h, w = 768 // cell, 1024 // cell
    a = im.reshape(h, cell, w, cell)[:, 1:cell-1, :, 1:cell-1].mean(axis=(1, 3)) if cell > 2 else im.reshape(h, cell, w, cell).mean(axis=(1, 3))
    v = np.clip(np.rint(a / 85.0), 0, 3).astype(np.uint8)
    dev = np.abs(a - v * 85.0).max()
    return v.reshape(-1), dev
def to_bytes(v):
    v = v[: len(v) // 4 * 4].reshape(-1, 4)
    return ((v[:, 0] << 6) | (v[:, 1] << 4) | (v[:, 2] << 2) | v[:, 3]).astype(np.uint8).tobytes()
if __name__ == '__main__':
    if sys.argv[1] == 'test':
        v, dev = cells(sys.argv[2], int(sys.argv[3]))
        x = 12345; exp = []
        for i in range(len(v)):
            x = (x * 1103515245 + 12345) & 0x7fffffff; exp.append((x >> 16) & 3)
        exp = np.array(exp, dtype=np.uint8)
        print('celle', len(v), 'sbagliate', int((v != exp).sum()), 'scarto massimo', float(dev))
    else:
        out = sys.argv[2]; parts = {}; tot = None
        for p in sys.argv[3:]:
            b = to_bytes(cells(p, 4)[0])
            magic, idx, n, ln, total, crc = struct.unpack('>2sBBHII', b[:14])
            assert magic == b'SF', (p, magic)
            pay = b[16:16 + ln]
            assert zlib.crc32(pay) == crc, ('crc', p)
            parts[idx] = pay; tot = n
            print(p[-30:], idx, n, ln, 'ok')
        assert sorted(parts) == list(range(tot)), sorted(parts)
        z = b''.join(parts[i] for i in range(tot))
        txt = zlib.decompress(z)
        open(out, 'wb').write(txt); print('scritto', out, len(z), len(txt))
