import { leagues, internationalPaths } from '../leagues.js';

const base = 'https://site.api.espn.com/apis/site/v2/sports/';
async function get(path) {
    const response = await fetch(base + path, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw Error(path + ' HTTP ' + response.status);
    return response.json();
}

async function batches(items, fn) {
    for (let i = 0; i < items.length; i += 5) {
        await Promise.all(items.slice(i, i + 5).map(fn));
    }
}

export async function buildDirectory() {
    const groups = {};

    const directories = leagues.filter(([path]) => !path.startsWith('golf/') && path !== 'tennis/wta');
    await batches(directories, async ([path, sport, label]) => {
        const json = await get(path + '/teams?limit=1000');
        let teams = json.sports?.[0]?.leagues?.[0]?.teams || [];
        if (!teams.length && label.startsWith('NCAA')) {
            const month = sport === 'Lacrosse' ? '04' : '10';
            const now = new Date();
            const season = now.getUTCFullYear() - (now.getUTCMonth() + 1 < Number(month) ? 1 : 0);
            const scores = await get(path + '/scoreboard?dates=' + season + month + '&limit=1000');
            teams = scores.events.flatMap(e => e.competitions[0].competitors);
        }
        const group = internationalPaths.has(path) ? 'International ' + sport : label;
        const names = groups[group] ||= [];
        for (const { team } of teams) {
            if (!team.displayName) continue;
            names.push(team.displayName);
        }
    });

    const rankings = await get('tennis/wta/rankings?limit=500');
    const tennis = groups['WTA Tennis'] = rankings.rankings[0].ranks.map(r => r.athlete.displayName);
    const now = new Date();
    const year = now.getUTCFullYear() - (now.getUTCMonth() < 6 ? 1 : 0);
    const draws = await get('tennis/wta/scoreboard?dates=' + year + '07');
    for (const event of draws.events) {
        for (const group of event.groupings || []) {
            if (!/^Women's /.test(group.grouping.displayName)) continue;
            for (const match of group.competitions || []) {
                for (const c of match.competitors || []) {
                    if (c.athlete?.displayName) tennis.push(c.athlete.displayName);
                    for (const a of c.roster?.athletes || []) if (a.displayName) tennis.push(a.displayName);
                }
            }
        }
    }
    for (const key of Object.keys(groups)) {
        groups[key] = [...new Set(groups[key])].sort();
        if (!groups[key].length) delete groups[key];

    }
    return { groups };
}
