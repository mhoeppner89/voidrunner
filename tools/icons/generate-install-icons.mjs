// Run from any directory with the project's pinned Playwright Chromium installed.
import {mkdir, readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';

const source = await readFile(new URL('../../favicon.svg', import.meta.url), 'utf8');
const directory = new URL('../../assets/icons/', import.meta.url);
await mkdir(directory, {recursive: true});
process.chdir(tmpdir());
const browser = await chromium.launch({args: ['--no-sandbox', '--disable-gpu-sandbox']});
try {
    const page = await browser.newPage({deviceScaleFactor: 1});
    for (const [name, size, maskable] of [
        ['apple-touch-icon', 180], ['voidrunner-192', 192], ['voidrunner-512', 512], ['voidrunner-maskable-512', 512, true],
    ]) {
        await page.setViewportSize({width: size, height: size});
        // Only the mark scales. Its farthest vertex fits the maskable circle (r = 40%).
        await page.setContent(`<style>body{margin:0;background:#06153a;display:grid;place-items:center;height:100vh}
            svg{display:block;width:${maskable ? '76%' : '100%'}}svg rect{display:none}</style>${source}`);
        await page.screenshot({path: fileURLToPath(new URL(name + '.png', directory))});
    }
} finally {
    await browser.close();
}
