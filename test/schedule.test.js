import test from 'node:test';
import assert from 'node:assert/strict';
import { internationalPaths, leagues } from '../leagues.js';
import { tournaments } from '../individual.js';

test('club competitions and national teams have separate filters', () => {
    assert.equal(new Set(leagues.map(([path]) => path)).size, leagues.length);
    assert.equal(internationalPaths.has('soccer/fifa.w.champions_cup'), false);
    assert.equal(internationalPaths.has('soccer/fifa.wwc'), true);
    assert.equal(internationalPaths.has('basketball/womens-college-basketball'), false);
});

test('only women’s tennis draws are shown on shared tournament feeds', () => {
    const competitors = ['home', 'away'].map(homeAway => ({
        homeAway, roster: { displayName: homeAway }, linescores: [{ value: 0 }]
    }));
    const groupings = ["Men's Singles", "Women's Singles", "Women's Doubles", 'Mixed Doubles']
        .map((displayName, id) => ({
            grouping: { displayName }, competitions: [{ id, competitors }]
        }));
    const matches = tournaments([{ groupings }], 'tennis/wta', 'Tennis', 'WTA');
    assert.deepEqual(matches.map(m => m.eventId), ['1', '2']);
    assert.equal(matches[0].home_team.score, '0');
});
