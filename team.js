import { college, internationalPaths } from './leagues.js';

// ESPN uses different filename conventions across sports.
function espnLogo(path, id, abbreviation) {
    const base = 'https://a.espncdn.com/i/teamlogos/';
    const code = abbreviation.toLowerCase();
    if (path === 'basketball/wnba' && /^[a-z]{2,4}$/.test(code))
        return base + 'wnba/500/' + code + '.png';
    if (internationalPaths.has(path) && path.startsWith('soccer/') && /^[a-z]{3}$/.test(code))
        return base + 'countries/500/' + code + '.png';
    if (!/^[1-9]\d*$/.test(id)) return;
    const folder = college.some(([slug]) => slug === path) ? 'ncaa'
        : path === 'hockey/pwhl' ? 'pwhl'
        : path.startsWith('soccer/') ? 'soccer' : null;
    if (folder) return base + folder + '/500/' + id + '.png';
}

export function team(c, path) {
    if (!c) return null;
    const t = c.team || c;
    const id = String(t.id || c.id || '');
    const abbreviation = t.abbreviation || c.abbreviation || '';
    const urls = new Set();
    function collect(value) {
        if (Array.isArray(value)) return value.forEach(collect);
        if (value && typeof value === 'object')
            return collect(value.href || value.url || value.src);
        if (typeof value !== 'string') return;
        try {
            const url = new URL(value.trim().replace(/^(?:http:)?\/\//i, 'https://'));
            if (url.protocol === 'https:' && !/\.(avif|heic|jxl)$/i.test(url.pathname))
                urls.add(url.href);
        } catch { /* Ignore malformed provider fields. */ }
    }
    for (const source of [t, c]) {
        collect([source.logo, source.logo_url, source.logoUrl, source.logos,
                 source.image, source.images]);
    }
    collect(espnLogo(path, id, abbreviation));
    const logos = [...urls].sort((a, b) =>
        Number(/\.png(?:[?#]|$)/i.test(b)) - Number(/\.png(?:[?#]|$)/i.test(a)));
    return {
        id, abbreviation, logos,
        logo_url: logos[0] || null,
        name: t.displayName || t.name || t.shortDisplayName || abbreviation,
        score: c.score ?? null
    };
}
