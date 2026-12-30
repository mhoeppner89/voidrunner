# Third-party notices

## Three.js

This project vendors the following files from Three.js release r179 for the self-contained static build:

- `public/vendor/three.module.min.js`
- `public/vendor/three.core.min.js`

Three.js is copyright its contributors and licensed under the MIT License. The vendored files retain their SPDX license headers.

Project source: https://github.com/mrdoob/three.js

All game-specific code, procedural geometry, interface art, names, dialogue, and synthesized audio in this artifact were created for this vertical slice. No proprietary Wing Commander: Privateer assets are included.

## Void VGA bitmap font

Derived from Daniel Hepper’s public-domain font8x8 collection (Marcel Sondaar / IBM VGA sources): https://github.com/dhepper/font8x8. Original bitmap headers, font generator and license are included under tools/assets/font8x8 and assets/fonts/LICENSE-font8x8.txt.

## Model delivery

The packaged game uses the MIT-licensed meshoptimizer 0.24.0 decoder by Arseny Kapoulkine and contributors. Older browsers use the MIT-licensed fflate 0.8.2 gzip decoder by Arjun Barrett. The distributions include their license files under `vendor/meshoptimizer-0.24.0` and `vendor/fflate-0.8.2`.

## QR Code Generator for JavaScript

The room invitation screen loads `vendor/qrcode.js` from qrcode-generator 2.0.4 by Kazuhiko Arase. Source at https://github.com/kazuhikoarase/qrcode-generator.

Copyright (c) 2009 Kazuhiko Arase

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Helix Bar figures

Body cross sections and joint measurements derived from MakeHuman Community [MPFB](https://github.com/makehumancommunity/mpfb2/tree/33c2ef9af463d4e3c245026dfb5e27902584102c) bundled assets (CC0 1.0).

Two finger tracks adapted from [Handcraft](https://github.com/kevintngo/handcraft), Card_r.

MIT License

Copyright (c) 2026 Kevin Ngo

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

### Port characters

The port characters use heads, hand meshes, expression targets and leg measurements
from the same CC0 MPFB release. The portrait-fitted cast uses the same base
mesh and expression targets in `src/game/portCast/opus/heads.bin`.
Its face textures are derived from the game's dialogue portraits.
The offline fitter uses the jacket, cheek
volume and smile code from [Humanoit](https://github.com/azakhary/humanoit/tree/7be097b523e7ee72f44a9f1845c4f15da371e1f5).
The game does not include Humanoit's third-party character packages or
texture maps.

MIT License

Copyright (c) 2026 Avetis Zakharyan and Humanoit contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
