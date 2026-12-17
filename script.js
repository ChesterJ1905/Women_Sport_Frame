
const $ = id => document.getElementById(id);

const KEY = 'wws-frame-v1';

function read(key, fallback) {
    try {
        return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
        return fallback;
    }
}

let prefs = {
    disabled: [],
    favorites: [],
    speed: 25,
    theme: 'lavender',
    ...read(KEY, {})
};

let data = read(KEY + '-cache', {
    events: [],
    sports: []
});

let page = 0;
let lastTurn = Date.now();
let busy = false;

const name = x =>
    typeof x === 'string'
        ? x
        : x?.name || x?.slug || '';

const sport = e => name(e.sport) || 'Other';

const normalize = s =>
    String(s || '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim();

const teams = e => [
    name(e.home_team),
    name(e.away_team),
    ...(Array.isArray(e.teams) ? e.teams.map(name) : []),
    ...String(e.title || '').split(/\s+(?:vs\.?|v\.?|at|@)\s+/i)
].filter(Boolean);

const favorite = e =>
    prefs.favorites.some(f =>
        teams(e).some(t =>
            (' ' + normalize(t) + ' ')
                .includes(' ' + normalize(f) + ' ')
        )
    );

const date = e => new Date(e.event_date);

const day = d =>
    new Intl.DateTimeFormat('en-CA', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(d);

function save() {
    localStorage.setItem(KEY, JSON.stringify(prefs));
    page = 0;
    lastTurn = Date.now();
    render();
}

function el(tag, cls, txt) {
    const n = document.createElement(tag);

    if (cls) n.className = cls;
    if (txt !== undefined) n.textContent = txt;

    return n;
}

// PASTEL THEMES

const palette = {
    lavender: ['Lavender', '#e3dcf7', '#66518f'],
    pink: ['Blush', '#f5dce5', '#914e68'],
    sage: ['Sage', '#dcebdc', '#3f7050'],
    blue: ['Sky blue', '#dbeaf8', '#365d89'],
    peach: ['Peach', '#f9e0ce', '#905434'],
    butter: ['Butter yellow', '#f6edc5', '#75621e'],
    mint: ['Mint', '#d4efe8', '#356e61']
};

function applyTheme() {
    const [, a, b] =
        palette[prefs.theme] || palette.lavender;

    document.documentElement.style.setProperty('--accent', a);
    document.documentElement.style.setProperty('--ink-accent', b);
}

function themeSettings() {
    $('palette').replaceChildren();

    for (const [key, [label, color]] of Object.entries(palette)) {
        const b = el('button', 'swatch', label);

        b.type = 'button';
        b.style.background = color;

        b.setAttribute(
            'aria-pressed',
            String(prefs.theme === key)
        );

        b.onclick = () => {
            prefs.theme = key;
            applyTheme();
            save();
            themeSettings();
        };

        $('palette').append(b);
    }
}

// TEAM LOGOS

function logoValue(t) {
    return t?.logo_url ||
        t?.logoUrl ||
        t?.logo ||
        t?.image_url ||
        t?.image ||
        t?.logos?.[0]?.href;
}

function addLogo(parent, t, explicit) {
    let raw = explicit || logoValue(t);

    if (raw && typeof raw === 'object') {
        raw = raw.url || raw.href;
    }

    let url;

    try {
        url = new URL(raw);

        if (url.protocol !== 'https:') return;
    } catch {
        return;
    }

    const img = el('img', 'team-logo');

    img.src = url.href;
    img.alt = '';
    img.title = name(t) || 'Team logo';
    img.onerror = () => img.remove();

    parent.append(img);
}

function logos(e) {
    const group = el('div', 'logos');

    const away = e.away_team || e.awayTeam;
    const home = e.home_team || e.homeTeam;

    if (away || home) {
        addLogo(
            group,
            away,
            e.away_team_logo_url ||
            e.away_team_logo ||
            e.awayTeamLogo
        );

        addLogo(
            group,
            home,
            e.home_team_logo_url ||
            e.home_team_logo ||
            e.homeTeamLogo
        );

    } else if (Array.isArray(e.teams)) {
        for (const t of e.teams.slice(0, 2)) {
            addLogo(group, t.team || t, logoValue(t));
        }
    }

    if (!group.children.length) {
        addLogo(
            group,
            e.league,
            e.logo_url ||
            e.league_logo_url ||
            e.league_logo
        );
    }

    return group;
}

// FILTER AND SORT GAMES

function filtered() {
    const today = day(new Date());

    return data.events.filter(e =>
        Number.isFinite(+date(e)) &&
        day(date(e)) >= today &&
        !prefs.disabled.includes(normalize(sport(e))) &&
        !/cancelled|canceled|completed|final|postponed/i
            .test(String(e.status || ''))

    ).sort((a, b) =>
        day(date(a)).localeCompare(day(date(b))) ||
        Number(favorite(b)) - Number(favorite(a)) ||
        date(a) - date(b)
    );
}

// PAGINATION

function pages() {
    const list = filtered();
    const out = [];

    let current = [];
    let used = 0;
    let prev = '';

    const capacity = Math.max(
        3,
        Math.min(7, Math.floor((innerHeight - 220) / 78))
    );

    for (const e of list) {
        const d = day(date(e));
        const cost = d === prev ? 1 : 1.35;

        if (current.length && used + cost > capacity) {
            out.push(current);
            current = [];
            used = 0;
            prev = '';
        }

        used += d === prev ? 1 : 1.35;

        current.push(e);
        prev = d;
    }

    if (current.length) {
        out.push(current);
    }

    return out;
}

// RENDER SCHEDULE

function render() {
    const p = pages();

    page = p.length ? page % p.length : 0;

    $('page').textContent =
        p.length ? `${page + 1} / ${p.length}` : '';

    $('games').replaceChildren();

    let prev = '';

    for (const e of p[page] || []) {
        const d = date(e);
        const key = day(d);

        if (key !== prev) {
            $('games').append(
                el(
                    'div',
                    'day',
                    d.toLocaleDateString(undefined, {
                        weekday: 'long',
                        month: 'long',
                        day: 'numeric'
                    })
                )
            );

            prev = key;
        }

        const row = el(
            'article',
            'game' + (favorite(e) ? ' favorite' : '')
        );

        row.append(
            el(
                'div',
                'time',
                d.toLocaleTimeString(undefined, {
                    hour: 'numeric',
                    minute: '2-digit'
                })
            )
        );

        const middle = el('div');

        middle.append(
            el(
                'div',
                'match',
                (favorite(e) ? '★ ' : '') +
                (e.title || teams(e).join(' vs. ') || 'Event')
            )
        );

        const venue = [
            e.venue?.name,
            e.venue?.city
        ].filter(Boolean).join(' · ');

        middle.append(
            el(
                'div',
                'meta',
                [sport(e), venue].filter(Boolean).join(' · ')
            )
        );

        const matchup = el('div', 'matchup');

        matchup.append(logos(e), middle);

        row.append(
            matchup,
            el('div', 'league', name(e.league) || sport(e))
        );

        $('games').append(row);
    }

    if (!p.length) {
        $('games').append(
            el(
                'p',
                '',
                data.updatedAt
                    ? 'No upcoming games match your settings.'
                    : 'Loading schedule…'
            )
        );
    }

    $('updated').textContent = data.updatedAt
        ? 'Updated ' + new Date(data.updatedAt)
            .toLocaleTimeString(undefined, {
                hour: 'numeric',
                minute: '2-digit'
            })
        : '';
}

// SETTINGS MENU

function settings() {
    themeSettings();

    const sports = [
        ...new Set([
            ...data.sports.map(name),
            ...data.events.map(sport)
        ].filter(Boolean))
    ].sort();

    $('sports').replaceChildren();

    for (const s of sports) {
        const l = el('label');
        const c = document.createElement('input');

        c.type = 'checkbox';
        c.checked = !prefs.disabled.includes(normalize(s));

        c.onchange = () => {
            prefs.disabled = prefs.disabled.filter(
                x => x !== normalize(s)
            );

            if (!c.checked) {
                prefs.disabled.push(normalize(s));
            }

            save();
        };

        l.append(c, document.createTextNode(s));

        $('sports').append(l);
    }

    $('teams').replaceChildren(
        ...[...new Set(data.events.flatMap(teams))]
            .sort()
            .map(t => {
                const o = el('option');
                o.value = t;
                return o;
            })
    );

    $('favorites').replaceChildren();

    for (const f of prefs.favorites) {
        const b = el('button', 'chip', f + ' ×');

        b.onclick = () => {
            prefs.favorites = prefs.favorites.filter(x => x !== f);
            save();
            settings();
        };

        $('favorites').append(b);
    }

    $('speed').value = String(prefs.speed);
}

// FETCH ESPN SCHEDULE

async function refresh() {
    if (busy) return;

    busy = true;

    try {
        const r = await fetch('/api/schedule');
        const raw = await r.text();

        let v;

        try {
            v = JSON.parse(raw);
        } catch {
            throw Error(
                `Schedule endpoint returned HTTP ${r.status}, not JSON`
            );
        }

        if (!r.ok || !Array.isArray(v.events)) {
            throw Error(v.error || 'Schedule unavailable');
        }

        data = v;

        try {
            localStorage.setItem(
                KEY + '-cache',
                JSON.stringify(v)
            );
        } catch {}

        $('notice').textContent = v.stale
            ? 'Showing saved schedule; provider temporarily unavailable.'
            : v.possiblyIncomplete
                ? 'Some leagues are temporarily unavailable.'
                : '';

        render();

        if ($('panel').open) {
            settings();
        }

    } catch (e) {
        $('notice').textContent =
            'Could not update: ' + e.message +
            (data.updatedAt ? ' — showing saved schedule.' : '');

        render();

    } finally {
        busy = false;
    }
}

// BUTTONS

$('settings').onclick = () => {
    settings();
    $('panel').showModal();
};

$('close').onclick = () => {
    $('panel').close();
    lastTurn = Date.now();
};

$('favoriteForm').onsubmit = e => {
    e.preventDefault();

    const t = $('team').value.trim();

    if (
        t &&
        !prefs.favorites.some(
            f => normalize(f) === normalize(t)
        )
    ) {
        prefs.favorites.push(t);
    }

    $('team').value = '';

    save();
    settings();
};

$('speed').onchange = () => {
    prefs.speed = Number($('speed').value);
    save();
};

$('next').onclick = () => {
    page++;
    render();
    lastTurn = Date.now();
};

// CLOCK AND AUTOMATIC ROTATION

function tick() {
    const d = new Date();

    $('clock').textContent =
        d.toLocaleTimeString(undefined, {
            hour: 'numeric',
            minute: '2-digit'
        });

    $('date').textContent =
        d.toLocaleDateString(undefined, {
            weekday: 'long',
            month: 'long',
            day: 'numeric'
        });

    if (
        !$('panel').open &&
        prefs.speed &&
        Date.now() - lastTurn >= prefs.speed * 1000
    ) {
        page++;
        render();
        lastTurn = Date.now();
    }
}

window.addEventListener('resize', () => {
    page = 0;
    render();
});

// START APPLICATION

applyTheme();
tick();
render();

if (
    !data.updatedAt ||
    Date.now() - Date.parse(data.updatedAt) >= 30 * 60 * 1000
) {
    refresh();
}

setInterval(tick, 1000);
setInterval(refresh, 30 * 60 * 1000);
