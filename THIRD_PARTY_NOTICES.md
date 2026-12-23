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
