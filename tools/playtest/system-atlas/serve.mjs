// Serve the checkout on loopback, including the optional ignored measurements.
import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {extname, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const mime = {'.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css',
    '.json':'application/json', '.svg':'image/svg+xml', '.woff2':'font/woff2', '.webp':'image/webp'};
const server = createServer(async (req, res) => {
    try {
        const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
        const file = resolve(root, '.' + path + (path.endsWith('/') ? 'index.html' : ''));
        if (!file.startsWith(resolve(root) + sep) || !(await stat(file)).isFile()) throw Error();
        res.setHeader('Content-Type', mime[extname(file)] || 'application/octet-stream');
        createReadStream(file).on('error', () => res.destroy()).pipe(res);
    } catch { res.writeHead(404).end(); }
});
server.listen(Number(process.env.PORT || 4173), '127.0.0.1', () =>
    console.log('http://127.0.0.1:' + server.address().port + '/tools/playtest/system-atlas/'));
