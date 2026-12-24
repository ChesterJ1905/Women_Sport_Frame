import { individual, individualScore } from '../individual.js';
import { team } from '../team.js';

import { leagues, superLeague } from '../leagues.js';
import { superScore } from '../super-league.js';

const BASE = 'https://site.api.espn.com/apis/site/v2/sports';

const allowed = new Set(leagues.map(([path]) => path));

export default async function handler(req, res) {
    const path = String(req.query.path || '');
    const id = String(req.query.id || '');

    if (req.method !== 'GET') {
        return res.status(405).json({
            error: 'Method not allowed'
        });
    }

    const validId = path === superLeague ? /^[a-zA-Z0-9]{1,32}$/ : /^\d+$/;
    if (!allowed.has(path) || !validId.test(id)) {
        return res.status(400).json({
            error: 'Invalid game'
        });
    }

    try {
        if (individual(path)) {
            const score = await individualScore(BASE, path, id, req.query.date);
            res.setHeader('Cache-Control', 'public, max-age=20');
            return res.status(200).json(score);
        }
        if (path === superLeague && !/^\d+$/.test(id)) {
            const score = await superScore(id);
            res.setHeader('Cache-Control', 'public, max-age=20');
            return res.status(200).json(score);
        }
        const response = await fetch(
            `${BASE}/${path}/summary?event=${id}`,
            {
                headers: {
                    Accept: 'application/json',
                    'User-Agent': 'Mozilla/5.0'
                },
                signal: AbortSignal.timeout(12000)
            }
        );

        if (!response.ok) {
            throw Error(`ESPN returned HTTP ${response.status}`);
        }

        const data = await response.json();
        const game = data.header?.competitions?.[0];

        if (!game) {
            throw Error('Score information unavailable');
        }

        const status = game.status?.type || {};

        const teams = (game.competitors || []).map(c => ({
            ...team(c, path),
            side: c.homeAway,
            winner: c.winner || false
        }));

        const broadcasts = (game.broadcasts || []).flatMap(b =>
            b.names || []
        );

        res.setHeader(
            'Vercel-CDN-Cache-Control',
            'public, s-maxage=20'
        );

        res.setHeader(
            'Cache-Control',
            'public, max-age=10'
        );

        return res.status(200).json({
            state: status.state || 'pre',
            status: status.detail ||
                    status.description ||
                    'Scheduled',

            clock: game.status?.displayClock || '',
            period: game.status?.period || 0,

            teams,
            broadcast: broadcasts.join(', '),

            updatedAt: new Date().toISOString()
        });

    } catch (error) {
        res.setHeader('Cache-Control', 'no-store');

        return res.status(502).json({
            error: error.message
        });
    }
}
