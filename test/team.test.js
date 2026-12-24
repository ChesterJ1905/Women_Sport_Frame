import test from 'node:test';
import assert from 'node:assert/strict';
import { team } from '../team.js';

test('uses ESPN IDs or codes according to the league', () => {
    for (const [path, id, abbreviation, file] of [
        ['basketball/womens-college-basketball', '41', 'CONN', 'ncaa/500/41.png'],
        ['basketball/wnba', '16', 'WSH', 'wnba/500/wsh.png'],
        ['soccer/usa.nwsl', '21422', 'LA', 'soccer/500/21422.png'],
        ['soccer/fifa.wwc', '21302', 'ALG', 'countries/500/alg.png'],
        ['hockey/pwhl', '135279', 'BOS', 'pwhl/500/135279.png']
    ]) {
        const t = team({ id, team: { abbreviation }, score: 0 }, path);
        assert.equal(t.logo_url, 'https://a.espncdn.com/i/teamlogos/' + file);
        assert.equal(t.id, id);
        assert.equal(t.score, 0);
    }
});

test('collects distinct alternatives and prefers compatible images', () => {
    const t = team({
        team: {
            logo: 'invalid',
            logos: [{ href: '//example.org/a.avif' }, { url: 'http://example.org/a.png' }],
            image: { src: 'https://example.org/b.webp' }
        },
        logoUrl: 'https://example.org/a.png'
    }, 'hockey/pwhl');
    assert.deepEqual(t.logos, ['https://example.org/a.png', 'https://example.org/b.webp']);
});

test('keeps the abbreviation without inventing an ID', () => {
    const t = team({ team: { abbreviation: 'BOS', logo: 'javascript:void(0)' } }, 'hockey/pwhl');
    assert.equal(t.logo_url, null);
    assert.equal(t.abbreviation, 'BOS');
    assert.equal(team(undefined, 'hockey/pwhl'), null);
});
