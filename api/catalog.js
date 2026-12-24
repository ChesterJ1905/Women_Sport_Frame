import { buildDirectory } from '../scripts/directory.js';

let cached, pending, expires = 0;

export default async function catalog(req, res) {
    if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });
    try {
        if (Date.now() >= expires) {
            if (!pending) {
                pending = buildDirectory().then(data => {
                    cached = data;
                    expires = Date.now() + 7 * 86400000;
                }).finally(() => { pending = null; });
            }
            await pending;
        }
        res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800');
        return res.status(200).json(cached);
    } catch {
        res.setHeader('Cache-Control', 'no-store');
        return cached ? res.status(200).json(cached) :
            res.status(503).json({ error: 'Directory update unavailable' });
    }
}
