
const BASE = 'https://site.api.espn.com/apis/site/v2/sports';

const allowed = new Set([
    'basketball/wnba',
    'basketball/womens-college-basketball',
    'soccer/usa.nwsl',
    'soccer/usa.usl.w',
    'soccer/eng.w.1',
    'soccer/uefa.wchampions',
    'soccer/fifa.friendly.w',
    'soccer/fifa.wwc',
    'hockey/pwhl'
]);

export default async function handler(req, res) {
    const path = String(req.query.path || '');
    const id = String(req.query.id || '');

    if (req.method !== 'GET') {
        return res.status(405).json({
            error: 'Method not allowed'
        });
    }

    if (!allowed.has(path) || !/^\d+$/.test(id)) {
        return res.status(400).json({
            error: 'Invalid game'
        });
    }

    try {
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
            name: c.team?.displayName ||
                  c.team?.name ||
                  'Team',

            logo: c.team?.logo ||
                  c.team?.logos?.[0]?.href ||
                  null,

            score: c.score ?? null,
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
