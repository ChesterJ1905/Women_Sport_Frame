import { superLeague } from './leagues.js';

async function request(resource) {
    const response = await fetch('https://app.americansocceranalysis.com/api/v1/usls/' + resource,
        { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw Error('HTTP ' + response.status);
    const rows = await response.json();
    if (!Array.isArray(rows)) throw Error('Unexpected ASA response');
    return rows;
}

let clubs, expires = 0;
async function teams() {
    if (!clubs || Date.now() >= expires) {
        const rows = await request('teams');
        clubs = new Map(rows.map(t => [t.team_id, {
            id: t.team_id,
            name: t.team_name.replace(/^D\.C\./, 'DC'),
            abbreviation: t.team_abbreviation
        }]));
        expires = Date.now() + 86400000;
    }
    return clubs;
}

function stateOf(game) {
    if (/fulltime|final|completed|afterextratime|afterpenalties/i.test(game.status)) return 'post';
    if (/inprogress|live|half|playing|extratime/i.test(game.status)) return 'in';
    return 'pre';
}

function isoDay(key) {
    return key.slice(0, 4) + '-' + key.slice(4, 6) + '-' + key.slice(6);
}

export async function fixtures(start, end, dateKey, league) {
    // ASA timestamps are UTC. Include the next UTC day for evening games in the US.
    const until = new Date(Date.parse(isoDay(end)) + 86400000).toISOString().slice(0, 10);
    const rows = await request('games?start_date=' + isoDay(start) + '&end_date=' + until);
    if (!rows.length) return [];
    const names = await teams();
    return rows.map(g => {
        const home_team = names.get(g.home_team_id);
        const away_team = names.get(g.away_team_id);
        if (!home_team || !away_team) throw Error('Unknown club');
        const state = stateOf(g);
        return {
            id: superLeague + ':' + g.game_id, eventId: g.game_id, path: superLeague,
            title: away_team.name + ' vs. ' + home_team.name,
            event_date: new Date(g.date_time_utc.replace(' UTC', 'Z').replace(' ', 'T')).toISOString(),
            home_team, away_team, league, sport: 'Soccer', state,
            status: state === 'post' ? 'final' : g.status,
            statusDetail: g.status
        };
    }).filter(e => dateKey(e.event_date) >= start && dateKey(e.event_date) <= end);
}

export async function superScore(id) {
    const rows = await request('games?game_id=' + encodeURIComponent(id));
    const game = rows.find(g => g.game_id === id);
    if (!game) throw Error('Match unavailable');
    return {
        state: stateOf(game), status: game.status,
        teams: ['home', 'away'].map(side => ({
            side, id: game[side + '_team_id'], score: game[side + '_score']
        })),
        updatedAt: new Date().toISOString()
    };
}
