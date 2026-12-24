import { team } from '../team.js';

import { individual, tournaments } from '../individual.js';
import { leagues, superLeague, internationalPaths } from '../leagues.js';
import { fixtures } from '../super-league.js';

const BASE = 'https://site.api.espn.com/apis/site/v2/sports';
const TTL = 30 * 60 * 1000;

let cached;
let expires = 0;
let pending;

function dateKey(value) {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(new Date(value));

    const get = type =>
        parts.find(p => p.type === type).value;

    return get('year') + get('month') + get('day');
}

function day(offset) {
    return dateKey(Date.now() + offset * 86400000);
}

async function league([path, sport, league]) {
    const months = [...new Set([
        day(0).slice(0, 6),
        day(6).slice(0, 6)
    ])];

    const events = [];

    async function scoreboard(period) {
        const url =
            `${BASE}/${path}/scoreboard?dates=${period}&limit=1000` +
            (path === 'basketball/womens-college-basketball'
                ? '&groups=50'
                : '');

        const r = await fetch(url, {
            headers: {
                Accept: 'application/json',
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

        return data.events;
    }

    for (const month of months) {
        const batch = await scoreboard(month);
        if (batch.length < 1000) {
            events.push(...batch);
            continue;
        }
        // ESPN caps monthly results. Only split capped months into daily queries.
        const days = Array.from({ length: 7 }, (_, i) => day(i))
            .filter(key => key.startsWith(month));
        const daily = await Promise.all(days.map(scoreboard));
        events.push(...daily.flat());
    }

    const start = day(0);
    const end = day(6);

    const parsed = individual(path) ? tournaments(events, path, sport, league) : events.map(e => {
        const c = e.competitions?.[0] || {};
        const state = (c.status || e.status)?.type || {};

        const home = team(
            c.competitors?.find(t => t.homeAway === 'home'), path
        );

        const away = team(
            c.competitors?.find(t => t.homeAway === 'away'), path
        );

        const broadcasts = [
            ...(c.broadcasts || []).flatMap(b => b.names || []),
            ...(c.geoBroadcasts || []).map(b => b.media?.shortName)
        ].filter(Boolean);

        return {
            id: `${path}:${e.id}`,
            eventId: String(e.id),
            path,

            title: away && home
                ? `${away.name} vs. ${home.name}`
                : e.name,

            event_date: c.date || e.date,

            sport,
            league,

            international: internationalPaths.has(path),

            home_team: home,
            away_team: away,

            state: state.state || 'pre',

            status: state.completed
                ? 'final'
                : state.state === 'in'
                    ? 'live'
                    : state.description || 'scheduled',

            statusDetail: state.detail || '',

            broadcast: [...new Set(broadcasts)].join(', '),

            venue: {
                name: c.venue?.fullName,
                city: c.venue?.address?.city
            }
        };

    });

    const result = parsed.filter(e => {
        if (!Number.isFinite(Date.parse(e.event_date))) {
            return false;
        }

        const d = dateKey(e.event_date);

        if (e.end && d < start && dateKey(e.end) >= start) {
            e.scoreDate = d;
            e.event_date = new Date().toISOString();
            return true;
        }
        return d >= start && d <= end;
    });

    return [...new Map(
        result.map(e => [e.id, e])
    ).values()];
}

async function load() {
    const results = await Promise.allSettled(
        leagues.map(entry => league(entry).catch(error => {
            if (entry[0] === superLeague) return fixtures(day(0), day(6), dateKey, entry[2]);
            throw error;
        }))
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
        sportGroups: leagues.map(([path, sport, league]) => ({
            sport, level: league.startsWith('NCAA') ? 'College' :
                internationalPaths.has(path) ? 'International' : 'Professional'
        })),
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
        if (!cached || day(0) !== dateKey(cached.updatedAt) || Date.now() >= expires) {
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
