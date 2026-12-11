"""Run from this directory with Python 3 and a C99 compiler to regenerate sprites."""
import pathlib, struct, subprocess, tempfile, zlib
root = pathlib.Path(__file__).resolve().parent
def chunk(kind, data):
    return struct.pack(">I",len(data))+kind+data+struct.pack(">I",zlib.crc32(kind+data))
with tempfile.TemporaryDirectory() as tmp:
    binary = tmp+"/sculpt"
    subprocess.run(["cc","-O3",root/"render.c","-lm","-o",binary],check=True)
    for i in range(8):
        pixels = subprocess.check_output([binary,str(i)])
        rows = b"".join(b"\0"+pixels[j:j+1536] for j in range(0,len(pixels),1536))
        (root/f"{i}.png").write_bytes(b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">2I5B",384,384,8,6,0,0,0))+chunk(b"IDAT",zlib.compress(rows,9))+chunk(b"IEND",b""))
