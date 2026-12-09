"""Serve the proposed shadow patch for physical-device A/B tests without editing the checkout."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from signal import SIGTERM, signal
from shutil import copyfile
from subprocess import run
from sys import argv, exit
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

FILES = {"src/game/asteroidMaterials.js", "src/game/render.js"}
patch = Path(argv[1]).resolve()
port = int(argv[2])
ThreadingHTTPServer.request_queue_size = 128
signal(SIGTERM, lambda *_: exit(0))

with TemporaryDirectory(prefix="voidrunner-device-shadows-") as directory:
    overlay = Path(directory)
    for name in FILES:
        target = overlay / name
        target.parent.mkdir(parents=True, exist_ok=True)
        copyfile(name, target)
    run(["git", "apply", str(patch)], cwd=overlay, check=True)

    class Handler(SimpleHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def translate_path(self, path):
            key = urlsplit(path).path.lstrip("/")
            if key in FILES:
                return str(overlay / key)
            return super().translate_path(path)

    with ThreadingHTTPServer(("0.0.0.0", port), Handler) as server:
        server.serve_forever()
