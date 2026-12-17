
const BASE = 'https://site.api.espn.com/apis/site/v2/sports';
const TTL = 30 * 60 * 1000;

const leagues = [
    ['basketball/wnba', 'Basketball', 'WNBA'],
    ['basketball/womens-college-basketball', 'Basketball', 'NCAA Women’s Basketball'],
    ['soccer/usa.nwsl', 'Soccer', 'NWSL'],
    ['soccer/eng.w.1', 'Soccer', 'Women’s Super League'],
    ['soccer/uefa.wchampions', 'Soccer', 'Women’s Champions League'],
    ['soccer/fifa.friendly.w', 'Soccer', 'Women’s International Friendlies'],
    ['hockey/pwhl', 'Hockey', 'PWHL'],
    ['volleyball/womens-college-volleyball', 'Volleyball', 'NCAA Women’s Volleyball'],
    ['softball/college-softball', 'Softball', 'NCAA Softball'],
    ['lacrosse/womens-college-lacrosse', 'Lacrosse', 'NCAA Women’s Lacrosse']
];

let cached;
let expires = 0;
let pending;

function day(offset) {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(
        new Date(Date.now() + offset * 86400000)
    );

    const get = type =>
        parts.find(p => p.type === type).value;

    return get('year') + get('month') + get('day');
}

function team(c) {
    const t = c?.team;

    return t ? {
        name: t.displayName || t.name || t.shortDisplayName || '',
        logo_url: t.logo || t.logos?.[0]?.href || null
    } : null;
}

async function league([path, sport, league]) {
    // Fetch by month instead of using rejected date ranges.
    const months = [...new Set([
        day(0).slice(0, 6),
        day(6).slice(0, 6)
    ])];

    const events = [];

    for (const month of months) {
        const url =
            `${BASE}/${path}/scoreboard?dates=${month}&limit=1000` +
            (path === 'basketball/womens-college-basketball'
                ? '&groups=50'
                : '');

        const r = await fetch(url, {
            headers: {
                'Accept': 'application/json',
                'User-Agent': 'Mozilla/5.0'
            },
            signal: AbortSignal.timeout(15000)
        });

        if (!r.ok) {
            throw Error(`HTTP ${r.status}`);
        }

        const data = await r.json();

        if (!Array.isArray(data.events)) {
            throw Error('Unexpected ESPN response');
        }

        events.push(...data.events);
    }

    const start = day(0);
    const end = day(6);

    return events.map(e => {
        const c = e.competitions?.[0] || {};
        const state = (c.status || e.status)?.type || {};

        const home = team(
            c.competitors?.find(t => t.homeAway === 'home')
        );

        const away = team(
            c.competitors?.find(t => t.homeAway === 'away')
        );

        return {
            id: `${path}:${e.id}`,

            title: away && home
                ? `${away.name} vs. ${home.name}`
                : e.name,

            event_date: c.date || e.date,

            sport,
            league,

            home_team: home,
            away_team: away,

            status: state.completed
                ? 'final'
                : state.state === 'in'
                    ? 'live'
                    : state.description || 'scheduled',

            venue: {
                name: c.venue?.fullName,
                city: c.venue?.address?.city
            }
        };

    }).filter(e => {
        if (!Number.isFinite(Date.parse(e.event_date))) {
            return false;
        }

        const parts = new Intl.DateTimeFormat('en-US', {
            timeZone: 'America/New_York',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).formatToParts(new Date(e.event_date));

        const get = type =>
            parts.find(p => p.type === type).value;

        const d = get('year') + get('month') + get('day');

        return d >= start && d <= end;
    });
}
async function load() {
    const results = await Promise.allSettled(
        leagues.map(league)
    );

    const errors = results.flatMap((r, i) =>
        r.status === 'rejected'
            ? [`${leagues[i][2]}: ${r.reason.message}`]
            : []
    );

    if (errors.length === leagues.length) {
        throw Error(errors.join('; '));
    }

    const events = results.flatMap(r =>
        r.status === 'fulfilled' ? r.value : []
    );

    return {
        events,
        sports: [...new Set(leagues.map(l => l[1]))],
        updatedAt: new Date().toISOString(),
        possiblyIncomplete: errors.length > 0,
        errors
    };
}

export default async function handler(req, res) {
    if (req.method !== 'GET') {
        return res.status(405).json({
            error: 'Method not allowed'
        });
    }

    try {
        if (!cached || Date.now() >= expires) {
            if (!pending) {
                pending = load()
                    .then(v => {
                        cached = v;
                        expires = Date.now() + TTL;
                    })
                    .finally(() => {
                        pending = null;
                    });
            }

            await pending;
        }

        res.setHeader(
            'Cache-Control',
            'public, max-age=300'
        );

        res.setHeader(
            'Vercel-CDN-Cache-Control',
            'public, s-maxage=1800, stale-while-revalidate=600'
        );

        return res.status(200).json(cached);

    } catch (e) {
        console.error(e);

        res.setHeader('Cache-Control', 'no-store');

        return cached
            ? res.status(200).json({
                ...cached,
                stale: true
            })
            : res.status(502).json({
                error: e.message
            });
    }
}
