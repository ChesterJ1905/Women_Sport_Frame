import { internationalPaths } from './leagues.js';

export function individual(path) {
    return path === 'tennis/wta' || path.startsWith('golf/');
}

function player(c) {
    const name = c?.athlete?.displayName || c?.roster?.displayName;
    if (!name) return null;
    return {
        name, id: c.id, side: c.homeAway,
        score: c.linescores?.map(set => set.value).join(' ') || c.score || null
    };
}

export function tournaments(events, path, sport, league) {
    const result = [];
    for (const e of events) {
        if (sport === 'Golf') {
            const field = e.competitions?.[0]?.competitors || [];
            result.push({
                eventId: String(e.id), title: e.name, event_date: e.date, end: e.endDate,
                state: e.status?.type?.state, statusDetail: e.status?.type?.description,
                usa: field.some(c => c.athlete?.flag?.alt === 'USA'),
                leaderboard: field.slice(0, 10).map(c => ({
                    name: c.athlete?.displayName, score: c.score
                }))
            });
            continue;
        }
        // Major tournaments share a scoreboard across men's, women's and mixed draws.
        for (const group of e.groupings || []) {
            const draw = group.grouping?.displayName;
            if (!/^Women['’]s (Singles|Doubles)$/i.test(draw)) continue;
            for (const match of group.competitions || []) {
                const side = key => player(match.competitors?.find(c => c.homeAway === key));
                const home = side('home'), away = side('away');
                if (!home || !away) continue;
                result.push({
                    eventId: String(match.id), event_date: match.date,
                    title: away.name + ' vs. ' + home.name,
                    home_team: home, away_team: away,
                    state: match.status?.type?.state,
                    statusDetail: match.status?.type?.detail,
                    competition: [e.name, draw, match.round?.displayName].filter(Boolean).join(' · ')
                });
            }
        }
    }
    return result.map(e => ({
        ...e, path, sport, league, id: path + ':' + e.eventId,
        international: internationalPaths.has(path),
        status: e.state === 'post' ? 'final' : e.statusDetail
    }));
}

export async function individualScore(base, path, id, date) {
    if (!/^\d{8}$/.test(date)) throw Error('Invalid date');
    const response = await fetch(`${base}/${path}/scoreboard?dates=${date}`, {
        signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) throw Error('Scoreboard unavailable');
    const data = await response.json();
    const sport = path === 'tennis/wta' ? 'Tennis' : 'Golf';
    const match = tournaments(data.events, path, sport).find(e => e.eventId === id);
    if (!match) throw Error('Score unavailable');
    return {
        state: match.state, status: match.statusDetail,
        teams: [match.home_team, match.away_team].filter(Boolean),
        leaderboard: match.leaderboard, updatedAt: new Date().toISOString()
    };
}
