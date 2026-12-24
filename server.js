import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import schedule from './api/schedule.js';
import catalog from './api/catalog.js';
import score from './api/score.js';

const files = new Map([
    ['/sw.js', 'text/javascript'],
    ['/catalog.json', 'application/json'],
    ['/index.html', 'text/html'],
    ['/style.css', 'text/css'],
    ['/script.js', 'text/javascript']
]);
const routes = new Map([['/api/catalog', catalog], ['/api/schedule', schedule], ['/api/score', score]]);

const server = createServer(async (req, res) => {
    try {
        const url = new URL(req.url, 'http://localhost');
        const path = url.pathname === '/' ? '/index.html' : url.pathname;
        const handler = routes.get(path);
        if (handler) {
            req.query = Object.fromEntries(url.searchParams);
            res.status = code => { res.statusCode = code; return res; };
            res.json = value => {
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify(value));
            };
            await handler(req, res);
            return;
        }
        if (!files.has(path)) return res.writeHead(404).end();
        const body = await readFile(new URL('.' + path, import.meta.url));
        res.setHeader('Content-Type', files.get(path) + '; charset=utf-8');
        res.end(body);
    } catch (error) {
        console.error(error);
        res.writeHead(500).end();
    }
});

server.listen(Number(process.env.PORT || 3000), '127.0.0.1', () => {
    console.log('http://127.0.0.1:' + server.address().port);
});
