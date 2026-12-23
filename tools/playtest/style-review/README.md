# Flight art review

Serve the repository root with `npm run serve 4233`. With Chrome, Playwright
and FFmpeg installed, run the following commands in another terminal.

```sh
MOTION=1 node tools/playtest/style-review/capture.mjs
node tools/playtest/style-review/gallery.mjs
```

Open [the viewer](http://127.0.0.1:4233/output/flight-art/index.html). Without
MOTION the capture needs no encoder. The harness stages the real flight renderer
with shader diagnostics on and checks the camera and the reflected flash.
The Drift shot uses a local solo host worker. The camera, ships and cockpit
stay fixed for inspection. Azure advances one weather second per frame at
24 fps. Combat and the gate advance in real time.

Set VR_BASE_URL to use another source server, VR_ANGLE for a different Chrome
graphics backend, or SCENES=azure,combat,gate for a subset. World IDs also
work. Both commands accept VR_OUTPUT_DIR. The viewer optionally includes
a shipyard capture and matching `*-before` images in the output folder.
It reads JPEG first, then WebP. The generated thread.html embeds local image
paths for inline review.
