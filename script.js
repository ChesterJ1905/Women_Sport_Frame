
const $ = id => document.getElementById(id);

const KEY = 'wws-frame-v1';
const REFRESH = 30 * 60 * 1000;

const DEFAULT_FAVORITES = [
    'Washington Mystics',
    'Washington Spirit',
    'DC Power',
    'DC Power FC',
    'Washington Pro Volleyball',
    'Washington Freedom',
    'United States',
    'Team USA'
];

function read(key, fallback) {
    try {
        return JSON.parse(localStorage.getItem(key)) || fallback;
    } catch {
        return fallback;
    }
}

let prefs = {
    disabled: [],
    favorites: [...DEFAULT_FAVORITES],
    theme: 'lavender',
    usaOnly: true,
    ...read(KEY, {})
};

prefs.favorites = prefs.favorites.filter(f => !f.includes(' · '));

// Apply new favorites once, without overriding future changes.
if (!prefs.favoritesInitializedV2) {
    prefs.favorites = [...new Set([
        ...prefs.favorites,
        ...DEFAULT_FAVORITES
    ])];

    prefs.favoritesInitializedV2 = true;

    storePreferences();
}

let data = read(KEY + '-cache', {
    events: [],
    sports: []
});

let busy = false;
let activeGame = null;
let scoreTimer = null;

let scoreSession = 0;

// ADDITIONAL STYLING

const extraStyle = document.createElement('style');

extraStyle.textContent = `
    html {
        height: auto !important;
        overflow-y: auto !important;
    }

    body {
        height: auto !important;
        min-height: 100vh !important;
        overflow-y: auto !important;
        background: var(--bg);
    }

    main {
        height: auto !important;
        max-height: none !important;
        overflow: visible !important;
    }

    #games {
        height: auto !important;
        max-height: none !important;
        overflow: visible !important;
        padding-bottom: 24px;
    }

    #page, #next {
        display: none !important;
    }

    .game {
        cursor: pointer;
        flex-shrink: 0;
        transition: transform .15s, box-shadow .15s;
    }

    .game:active {
        transform: scale(.985);
    }

    .game.live-game {
        border-left: 4px solid #cb5454;
    }

    .live-label {
        display: inline-block;
        color: #b83e3e;
        background: #fce5e5;
        font-weight: 700;
        font-size: 11px;
        border-radius: 20px;
        padding: 4px 9px;
        margin-top: 5px;
    }

    .game-broadcast {
        font-size: 12px;
        opacity: .65;
        margin-top: 4px;
    }

    .extra-setting {
        padding: 14px 0;
        border-bottom: 1px solid #dedbd4;
    }

    .extra-setting label {
        display: flex;
        gap: 10px;
        align-items: center;
    }

    .extra-setting small {
        display: block;
        margin-top: 6px;
        opacity: .65;
    }

    .team-choice {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 10px;
        margin: 5px 0;
        background: #fffdf8;
        color: #30302d;
        border: 1px solid #e3e0d9;
        border-radius: 9px;
        cursor: pointer;
    }

    .team-choice.selected {
        background: var(--accent);
        border-color: var(--ink-accent);
    }

    #teamPicker {
        max-height: 240px;
        overflow-y: auto;
        margin-top: 10px;
    }

    #scoreDialog {
        position: fixed;
        width: 90vw;
        max-width: 700px;
        max-height: 85vh;
        overflow-y: auto;
        padding: 30px;
        border: 1px solid #dfdbd3;
        border-radius: 24px;
        background: var(--bg);
        color: var(--page-text);
        box-shadow: 0 20px 80px #0003;
        box-sizing: border-box;
    }

    #scoreDialog::backdrop {
        background: rgba(35, 32, 29, .48);
        backdrop-filter: blur(5px);
    }

    .score-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 15px;
    }

    .score-league {
        color: var(--ink-accent);
        font-size: 14px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 2px;
    }

    .score-close {
        background: var(--accent);
        border: none;
        border-radius: 50%;
        width: 38px;
        height: 38px;
        font-size: 22px;
        cursor: pointer;
        color: #292824;
    }

    .score-board {
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        gap: 22px;
        margin: 30px 0;
    }

    .score-team {
        text-align: center;
        min-width: 0;
    }

    .score-team .team-mark {
        width: 100px;
        height: 100px;
        font-size: 20px;
        margin: 0 auto 16px;
    }

    .score-team-name {
        font-size: 20px;
        font-weight: 700;
        overflow-wrap: anywhere;
    }

    .score-number {
        font-size: 65px;
        line-height: 1.2;
        font-weight: 800;
        color: var(--ink-accent);
        font-variant-numeric: tabular-nums;
    }

    .score-vs {
        font-size: 16px;
        color: #89867f;
        font-weight: 700;
    }

    .score-status {
        text-align: center;
        background: var(--accent);
        border-radius: 12px;
        padding: 14px;
        font-size: 18px;
        font-weight: 700;
    }

    .score-info {
        text-align: center;
        color: #716d66;
        font-size: 14px;
        line-height: 1.6;
        margin-top: 16px;
    }

    @media (max-width: 500px) {
        #scoreDialog {
            padding: 18px;
        }

        .score-team .team-mark {
            width: 65px;
            height: 65px;
            font-size: 14px;
        }

        .score-number {
            font-size: 44px;
        }

        .score-team-name {
            font-size: 15px;
        }

        .score-board {
            gap: 10px;
        }
    }
`;

document.head.append(extraStyle);

// HELPERS

function el(tag, cls, txt) {
    const n = document.createElement(tag);

    if (cls) n.className = cls;
    if (txt !== undefined) n.textContent = txt;

    return n;
}

const name = x =>
    typeof x === 'string'
        ? x
        : (x && (x.name || x.slug)) || '';

const sport = e => name(e.sport) || 'Other';

const normalize = s =>
    String(s || '')
        .toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l')
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim();

const date = e => new Date(e.event_date);

const calendarDay = new Intl.DateTimeFormat('en-US', {
    year: 'numeric', month: '2-digit', day: '2-digit'
});

function day(d) {
    const parts = calendarDay.formatToParts(d);

    const get = type =>
        parts.find(p => p.type === type).value;

    return get('year') +
           get('month') +
           get('day');
}

function teams(e) {
    const names = [name(e.home_team), name(e.away_team)].filter(Boolean);
    if (e.path === 'tennis/wta') return [].concat(...names.map(t => t.split(/\s*\/\s*/)));
    return names;
}

function isUSA(e) {
    if (e.usa) return true;
    return [e.home_team, e.away_team].some(t => {
        const n = normalize(name(t));
        const a = normalize(t && t.abbreviation);

        return a === 'usa' ||
               a === 'us' ||
               [
                   'united states',
                   'united states of america',
                   'usa',
                   'team usa',
                   'uswnt'
               ].includes(n);
    });
}

function isInternational(e) {
    if (typeof e.international === 'boolean') return e.international;
    return (e.path || "").startsWith('soccer/fifa.') ||
           String(e.id).startsWith('soccer/fifa.');
}

function favorite(e) {
    return prefs.favorites.some(f => {
        const target = normalize(f);
        if (!target) return false;
        if (['team usa', 'usa', 'united states', 'uswnt'].includes(target)) {
            return isInternational(e) && isUSA(e);
        }
        return teams(e).some(t => normalize(t) === target);
    });
}

function storePreferences() {
    try {
        localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch {
        // Keep the frame usable when browser storage is disabled or full.
    }
}

function save() {
    storePreferences();
    render();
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

function textColor(hex) {
    const channels = hex.slice(1).match(/../g).map(pair => {
        const v = parseInt(pair, 16) / 255;
        return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    const luminance = channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
    return luminance > .3 ? '#292824' : luminance > .179 ? '#000000' : '#ffffff';
}

function applyTheme() {
    const preset = palette[prefs.theme] || palette.lavender;
    const bg = prefs.background || '#f8f6f0';
    const accent = prefs.accent || preset[1];
    const style = document.documentElement.style;
    style.setProperty('--bg', bg);
    style.setProperty('--page-text', textColor(bg));
    style.setProperty('--accent', accent);
    style.setProperty('--accent-text', prefs.accent ? textColor(accent) : preset[2]);
    style.setProperty('--ink-accent', prefs.background || prefs.accent ? textColor(bg) : preset[2]);
    style.setProperty('--muted', prefs.background ? textColor(bg) : '#716d66');
    $('background').value = bg;
    $('accent').value = accent;
}

for (const key of ['background', 'accent']) {
    $(key).oninput = () => {
        prefs[key] = $(key).value;
        applyTheme();
        storePreferences();
    };
}

// TEAM LOGOS

// Let the browser cache ESPN images. Avoid retrying broken URLs on every score tick.
const failedLogos = new Map();

function logoUrls(t) {
    if (!t) return [];
    return [].concat(t.logo_url, t.logoUrl, t.logo, t.image, t.logos || [])
        .map(value => typeof value === 'string' ? value : value && (value.href || value.url))
        .filter(url => /^https:\/\//i.test(url));
}

function addLogo(parent, team) {
    if (!team) return;
    const initials = name(team).split(/\s+/).map(word => word.charAt(0)).join('');
    const label = (team.abbreviation || initials || '?').slice(0, 5).toUpperCase();
    const slot = el('span', 'team-mark', label);
    slot.title = name(team);
    parent.append(slot);

    const urls = [...new Set(logoUrls(team))];
    function loadNext() {
        const url = urls.shift();
        if (!url) return;
        if (failedLogos.get(url) > Date.now()) return loadNext();
        const img = el('img', 'team-logo');
        img.alt = '';
        img.onload = () => {
            if (img.naturalWidth <= 1 || img.naturalHeight <= 1) return img.onerror();
            failedLogos.delete(url);
            slot.textContent = '';
            slot.classList.add('loaded');
            slot.append(img);
        };
        img.onerror = () => {
            failedLogos.set(url, Date.now() + 300000);
            loadNext();
        };
        img.src = url;
    }
    loadNext();
}

function logos(e) {
    const group = el('div', 'logos');

    addLogo(group, e.away_team);
    addLogo(group, e.home_team);

    return group;
}

// FILTER AND SORT

function filtered() {
    const today = day(new Date());

    return data.events.filter(e => {
        if (!Number.isFinite(+date(e))) {
            return false;
        }

        if (day(date(e)) < today) {
            return false;
        }

        const isFavorite = (prefs.favoritesOnly || prefs.alwaysFavorites) && favorite(e);
        if (prefs.favoritesOnly && !isFavorite) return false;

        if (!(prefs.alwaysFavorites && isFavorite) && !sportEnabled(levelOf(e), competitionFilter(e))) {
            return false;
        }

        if (/cancelled|canceled|postponed/i.test(e.status || '')) return false;
        if (completed(e) && (!prefs.showFinals || day(date(e)) !== today)) return false;

        if (
            prefs.usaOnly &&
            isInternational(e) &&
            !isUSA(e)
        ) {
            return false;
        }

        return true;

    }).sort((a, b) =>
        day(date(a)).localeCompare(day(date(b))) ||
        Number(favorite(b)) - Number(favorite(a)) ||
        date(a) - date(b)
    );
}

const options = {
    textSize: 'medium', logoSize: 'medium', showFinals: false,
    night: false, nightStart: '22:00', nightEnd: '07:00'
};

function dimAt(now) {
    const time = now.toTimeString().slice(0, 5);
    const start = prefs.nightStart || options.nightStart;
    const end = prefs.nightEnd || options.nightEnd;
    const active = start < end ? time >= start && time < end : start !== end && (time >= start || time < end);
    document.body.classList.toggle('dim', !!prefs.night && active);
}

function displaySettings() {
    for (const [key, fallback] of Object.entries(options)) {
        if (typeof fallback === 'boolean') $(key).checked = !!prefs[key];
        else $(key).value = prefs[key] || fallback;
    }
    $('nightTimes').hidden = !prefs.night;
    $('games').style.fontSize = ({ small: '14px', large: '19px' })[prefs.textSize] || '16px';
    $('games').style.setProperty('--mark', ({ small: '32px', large: '54px' })[prefs.logoSize] || '40px');
    dimAt(new Date());
}

for (const key of Object.keys(options)) {
    $(key).onchange = () => {
        const input = $(key);
        prefs[key] = input.type === 'checkbox' ? input.checked : input.value || options[key];
        displaySettings();
        save();
    };
}

function selectSports(enabled) {
    prefs.sportChoices = {};
    for (const box of $('sports').querySelectorAll('input')) {
        box.checked = enabled;
        prefs.sportChoices[box.dataset.choice] = enabled;
    }
    save();
}
$('allSports').onclick = () => selectSports(true);
$('noSports').onclick = () => selectSports(false);

$('exportPrefs').onclick = () => {
    const file = new Blob([JSON.stringify({ frameVersion: 1, prefs }, null, 2)], { type: 'application/json' });
    const link = el('a');
    link.href = URL.createObjectURL(file);
    link.download = 'sports-frame-settings.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};

function parsePreferences(text) {
    const { frameVersion, prefs: source } = JSON.parse(text);
    const names = list => Array.isArray(list) && list.every(x => typeof x === 'string' && x.length <= 250);
    if (frameVersion !== 1 || !source || !names(source.favorites) || !names(source.disabled)) throw Error();
    const result = { favorites: source.favorites, disabled: source.disabled, favoritesInitializedV2: true };
    for (const key of ['usaOnly', 'favoritesOnly', 'alwaysFavorites', 'showFinals', 'night']) {
        if (key in source && typeof source[key] !== 'boolean') throw Error();
        result[key] = !!source[key];
    }
    if (source.sportChoices) {
        result.sportChoices = {};
        for (const [key, value] of Object.entries(source.sportChoices)) {
            if (!/^(Professional|International|College):/.test(key) || typeof value !== 'boolean') throw Error();
            result.sportChoices[key] = value;
        }
    }
    for (const key of ['nightStart', 'nightEnd', 'accent', 'background', 'textSize', 'logoSize']) {
        if (!(key in source)) continue;
        const pattern = key.startsWith('night') ? /^([01]\d|2[0-3]):[0-5]\d$/ :
            key.endsWith('Size') ? /^(small|medium|large)$/ : /^#[a-f0-9]{6}$/i;
        if (typeof source[key] !== 'string' || !pattern.test(source[key])) throw Error();
        result[key] = source[key];
    }
    result.theme = Object.keys(palette).includes(source.theme) ? source.theme : 'lavender';
    return result;
}

$('importPrefs').onclick = () => $('prefsFile').click();
$('prefsFile').onchange = () => {
    const file = $('prefsFile').files[0];
    if (!file) return;
    $('prefsFile').value = '';
    const fail = () => { $('prefsNotice').textContent = 'Choose a valid sports frame settings file.'; };
    if (file.size > 1000000) return fail();
    const reader = new FileReader();
    reader.onerror = fail;
    reader.onload = () => {
        let imported;
        try { imported = parsePreferences(reader.result); } catch { return fail(); }
        prefs = imported;
        applyTheme();
        displaySettings();
        save();
        settings();
        $('prefsNotice').textContent = 'Preferences imported.';
    };
    reader.readAsText(file);
};

let nextFavorites = [];
function countdown(now) {
    const next = nextFavorites.find(e => e.state !== 'in' && !completed(e) && date(e) > now);
    if (!next) {
        $('countdown').textContent = '';
        return;
    }
    const minutes = Math.ceil((date(next) - now) / 60000);
    const hours = Math.floor(minutes / 60);
    const time = (hours >= 24 ? Math.floor(hours / 24) + 'd ' : '') +
        (hours ? hours % 24 + 'h ' : '') + minutes % 60 + 'm';
    $('countdown').textContent = '★ ' + next.title + ' in ' + time;
}

function completed(e) {
    return e.state === 'post' || /completed|^final/i.test(e.status || '');
}

function cardScore(e) {
    const final = completed(e);
    const live = e.state === 'in' || e.status === 'live';
    if (!final && !live) return '';
    const score = t => t && t.score != null ? String(t.score) : '';
    const away = score(e.away_team), home = score(e.home_team);
    const result = away && home ? away + ' – ' + home : '';
    const leader = e.leaderboard && e.leaderboard[0];
    return [final ? 'Final' : 'Live', leader ? leader.name + ' ' + (leader.score || '') : result,
        live && e.statusDetail && e.statusDetail !== 'Live' ? e.statusDetail : ''].filter(Boolean).join(' · ');
}

const cardRows = new Map();
const scoreRequests = new Map();
const recentScores = new Map();
let polling = false;

async function request(url, timeout = 20000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
        const response = await fetch(url, { signal: controller.signal });
        const value = await response.json();
        if (!response.ok) throw Error(value.error || 'Service unavailable');
        return value;
    } finally {
        clearTimeout(timer);
    }
}

function getScore(e) {
    if (scoreRequests.has(e.id)) return scoreRequests.get(e.id);
    const parts = String(e.id).split(':');
    const query = new URLSearchParams({ path: e.path || parts[0], id: e.eventId || parts[1] });
    if (e.competition || e.leaderboard) {
        query.set('date', e.scoreDate || date(e).toISOString().slice(0, 10).replace(/-/g, ''));
    }
    const task = request('/api/score?' + query).then(value => {
        if (data.events.some(game => game.id === e.id)) {
            recentScores.set(e.id, { value, at: Date.now() });
            const game = data.events.find(game => game.id === e.id);
            mergeScore(game, value);
            const row = cardRows.get(e.id);
            if (row) {
                if (completed(game) && !prefs.showFinals) render();
                else {
                    row.querySelector('.card-score').textContent = cardScore(game);
                    row.classList.toggle('live-game', game.state === 'in');
                    row.querySelector('.card-score').classList.toggle('live', game.state === 'in');
                }
            }
        }
        return value;
    }).finally(() => scoreRequests.delete(e.id));
    scoreRequests.set(e.id, task);
    return task;
}

function mergeScore(game, value) {
    if (!value.state || (completed(game) && value.state !== 'post')) return;
    game.state = value.state;
    game.status = value.state === 'post' ? 'final' : value.state === 'in' ? 'live' : 'scheduled';
    game.statusDetail = value.status;
    if (value.leaderboard) game.leaderboard = value.leaderboard;
    for (const team of value.teams || []) {
        const side = game[team.side + '_team'];
        if (side && team.score != null) side.score = team.score;
    }
}

async function pollCards() {
    if (polling || $('panel').open || document.hidden || !navigator.onLine) return;
    polling = true;
    try {
        const now = Date.now();
        const due = data.events.filter(e => {
            const row = cardRows.get(e.id);
            if (!row || completed(e) || (activeGame && activeGame.id === e.id)) return false;
            const live = e.state === 'in' || e.status === 'live';
            const age = now - date(e);
            if (!live && (age < 0 || age > 6 * 3600000 || e.leaderboard)) return false;
            const last = recentScores.get(e.id);
            if (last && now - last.at < (live ? 55000 : 115000)) return false;
            const rect = row.getBoundingClientRect();
            return rect.bottom > 0 && rect.top < window.innerHeight;
        });
        for (let i = 0; i < due.length; i += 3) {
            await Promise.all(due.slice(i, i + 3).map(game => getScore(game).catch(() => null)));
        }
    } finally {
        polling = false;
    }
}

// SINGLE-PAGE SCHEDULE

function render() {
    const games = $('games');

    if (!games) return;

    const previousScroll = window.scrollY;

    games.textContent = '';

    cardRows.clear();
    const list = filtered();
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    const todayKey = day(now);
    const tomorrowKey = day(tomorrow);
    nextFavorites = list.filter(e => !completed(e) && e.state !== 'in' && !e.leaderboard && favorite(e));
    countdown(now);

    let previousDay = '';

    for (const e of list) {
        const d = date(e);
        const key = day(d);

        if (key !== previousDay) {
            games.append(
                el('div', 'day',
                    (key === todayKey ? 'Today · ' : key === tomorrowKey ? 'Tomorrow · ' : '') +
                    d.toLocaleDateString(undefined, {
                        weekday: 'long',
                        month: 'long',
                        day: 'numeric'
                    })
                )
            );

            previousDay = key;
        }

        const live = e.state === 'in' || e.status === 'live';

        const row = el(
            'article',
            'game' +
            (favorite(e) ? ' favorite' : '') +
            (live ? ' live-game' : '')
        );

        row.tabIndex = 0;
        row.setAttribute('role', 'button');

        row.setAttribute(
            'aria-label',
            'View game details: ' + e.title
        );

        row.onclick = () => openScore(e);

        row.onkeydown = event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                openScore(e);
            }
        };

        const timeBox = el('div', 'time');

        timeBox.append(
            el('div', '',
                e.leaderboard ? 'Tournament' : d.toLocaleTimeString(undefined, {
                    hour: 'numeric',
                    minute: '2-digit'
                })
            )
        );



        row.append(timeBox);

        const middle = el('div');

        middle.append(
            el(
                'div',
                'match',
                (favorite(e) ? '★ ' : '') +
                (e.title || teams(e).join(' vs. '))
            )
        );

        const venue = [
            e.venue && e.venue.name,
            e.venue && e.venue.city
        ].filter(Boolean).join(' · ');

        middle.append(
            el('div', 'meta',
                [sport(e), e.competition, venue].filter(Boolean).join(' · ')
            )
        );

        middle.append(el('div', 'card-score' + (live ? ' live' : ''), cardScore(e)));
        if (e.broadcast) {
            middle.append(
                el('div', 'game-broadcast', 'TV / Stream · ' + e.broadcast.split(', ').join(' · '))
            );
        }

        const matchup = el('div', 'matchup');

        matchup.append(logos(e), middle);

        row.append(
            matchup,
            el('div', 'league', name(e.league) || sport(e))
        );

        cardRows.set(e.id, row);
        games.append(row);
    }

    if (!list.length && (data.updatedAt || !$('notice').textContent)) {
        games.append(
            el('p', '',
                data.updatedAt
                    ? 'No upcoming games match your settings.'
                    : 'Loading schedule…'
            )
        );
    }

    if ($('updated')) {
        $('updated').textContent = data.updatedAt
            ? 'Updated ' +
              new Date(data.updatedAt).toLocaleTimeString(
                  undefined,
                  {
                      hour: 'numeric',
                      minute: '2-digit'
                  }
              )
            : '';
    }

    window.scrollTo(0, previousScroll);
}

// SETTINGS

function createExtraSettings() {
    if ($('usaOnlyToggle')) return;

    for (const key of ['favoritesOnly', 'alwaysFavorites']) {
        $(key).onchange = () => {
            prefs[key] = $(key).checked;
            save();
        };
    }

    const section = el('div', 'extra-setting');

    const label = el('label');
    const checkbox = document.createElement('input');

    checkbox.id = 'usaOnlyToggle';
    checkbox.type = 'checkbox';
    checkbox.checked = prefs.usaOnly;

    checkbox.onchange = () => {
        prefs.usaOnly = checkbox.checked;
        save();
    };

    label.append(
        checkbox,
        document.createTextNode('Only show Team USA internationally')
    );

    section.append(
        label,
        el('small', '',
            'Turn this off to display other international teams.'
        )
    );

    $('sports').after(section);

    const picker = el('div');
    picker.id = 'teamPicker';

    $('favoriteForm').after(picker);

    $('directory').onchange = () => {
        $('team').value = '';
        renderTeamPicker();
    };
    $('team').addEventListener('input', renderTeamPicker);
}

let directory = {};
let lookup = [];
let loadingDirectory = false;

let directoryChecked = 0;
function showDirectory(groups) {
    directory = groups;
    const selected = $('directory').value;
    $('directory').options.length = 1;
    const priority = ['WTA Tennis', 'Women’s Super League', 'Women’s Champions League', 'WNBA', 'NWSL'];
    for (const key of new Set(priority.concat(Object.keys(directory).sort()))) {
        if (!directory[key]) continue;
        const option = el('option', '', key);
        option.value = key;
        $('directory').append(option);
    }
    $('directory').value = directory[selected] ? selected : '';
    lookup = [...new Set([].concat(...Object.values(directory)))].sort();
    renderTeamPicker();
}

async function loadDirectory() {
    if (loadingDirectory || (lookup.length && Date.now() < directoryChecked)) return;
    loadingDirectory = true;
    try {
        const saved = read(KEY + '-directory', {});
        if (!lookup.length) {
            if (saved.groups) showDirectory(saved.groups);
            else {
                try { showDirectory((await request('/catalog.json')).groups); } catch {}
            }
        }
        directoryChecked = saved.expires || 0;
        if (navigator.onLine && Date.now() >= directoryChecked) {
            const { groups } = await request('/api/catalog', 60000);
            if (!groups || !groups['WTA Tennis']) throw Error();
            directoryChecked = Date.now() + 7 * 86400000;
            showDirectory(groups);
            try {
                localStorage.setItem(KEY + '-directory', JSON.stringify({ groups, expires: directoryChecked }));
            } catch {}
        }
    } catch {
        directoryChecked = Date.now() + 3600000;
    } finally {
        loadingDirectory = false;
        renderTeamPicker();
    }
}

function availableNames() {
    const group = directory[$('directory').value];
    if (group) return group;
    return [...new Set([].concat(...data.events.map(teams), 'Team USA', lookup))];
}

function validFavorite(names) {
    const query = normalize($('team').value);
    if (!query || prefs.favorites.some(f => normalize(f) === query)) return null;
    return names.find(n => normalize(n) === query);
}

function renderTeamPicker() {
    const picker = $('teamPicker');
    if (!picker) return;
    picker.textContent = '';
    picker.scrollTop = 0;
    const query = normalize($('team').value);
    const names = availableNames();
    $('addFavorite').disabled = !validFavorite(names);
    const matches = names.filter(t => !query || normalize(t).includes(query));
    const selected = new Set(prefs.favorites.map(normalize));
    if (!matches.length) {
        picker.append(el('small', '', loadingDirectory ? 'Loading directory…' : 'No matches. Check the spelling or choose another competition.'));
        return;
    }
    // Limit DOM size on the photo frame. Search always covers the full directory.
    let index = 0;
    function more() {
        for (const t of matches.slice(index, index + 50)) {
            const active = selected.has(normalize(t));
            const button = el('button', 'team-choice' + (active ? ' selected' : ''));
            button.type = 'button';
            button.setAttribute('aria-pressed', String(active));
            button.append(el('span', '', t), el('span', '', active ? '★' : '☆'));
            button.onclick = () => {
                if (active) prefs.favorites = prefs.favorites.filter(f => normalize(f) !== normalize(t));
                else prefs.favorites.push(t);
                save();
                settings();
            };
            picker.append(button);
        }
        index += 50;
        if (index < matches.length) {
            const next = el('button', 'chip', 'Show more');
            next.type = 'button';
            next.onclick = () => { next.remove(); more(); };
            picker.append(next);
        }
    }
    more();
}

function levelOf(e) {
    if (isInternational(e)) return 'International';
    return /^NCAA/i.test(name(e.league)) ? 'College' : 'Professional';
}

function sportKey(level, label) {
    return level + ':' + normalize(label);
}

const soccerFilters = {
    'soccer/usa.nwsl': 'NWSL',
    'soccer/usa.nwsl.cup': 'NWSL',
    'soccer/eng.w.1': 'Women’s Super League',
    'soccer/uefa.wchampions': 'UEFA Women’s Champions League',
    'soccer/uefa.wchampions_qual': 'UEFA Women’s Champions League'
};

function competitionFilter(e) {
    if (levelOf(e) !== 'Professional' || sport(e) !== 'Soccer') return sport(e);
    return soccerFilters[e.path] || 'Other soccer';
}

function sportEnabled(level, label) {
    if (level === 'Professional' && Object.values(soccerFilters).concat('Other soccer').includes(label)) {
        const choice = sportKey(level, label);
        if (!prefs.sportChoices || !(choice in prefs.sportChoices)) return sportEnabled(level, 'Soccer');
    }
    const key = sportKey(level, label);
    if (prefs.sportChoices && key in prefs.sportChoices) return prefs.sportChoices[key];
    return !prefs.disabled.includes(normalize(label));
}

function sportSettings() {
    const groups = data.sportGroups || data.events.map(e => ({
        level: levelOf(e), sport: sport(e)
    }));
    $('sports').textContent = '';
    for (const level of ['Professional', 'College', 'International']) {
        const labels = [...new Set(groups.filter(g => g.level === level).map(g => g.sport))].sort();
        if (level === 'Professional' && labels.includes('Soccer')) {
            labels.splice(labels.indexOf('Soccer'), 1, ...new Set(Object.values(soccerFilters)), 'Other soccer');
        }
        if (!labels.length) continue;
        const group = el('fieldset', 'sport-group');
        group.append(el('legend', '', level));
        const choices = el('div', 'choices');
        for (const label of labels) {
            const row = el('label');
            const box = el('input');
            box.type = 'checkbox';
            box.dataset.choice = sportKey(level, label);
            box.checked = sportEnabled(level, label);
            box.onchange = () => {
                if (!prefs.sportChoices) prefs.sportChoices = {};
                prefs.sportChoices[sportKey(level, label)] = box.checked;
                save();
            };
            row.append(box, document.createTextNode(label));
            choices.append(row);
        }
        group.append(choices);
        $('sports').append(group);
    }
}

function settings() {
    createExtraSettings();
    $('favoritesOnly').checked = !!prefs.favoritesOnly;
    $('alwaysFavorites').checked = !!prefs.alwaysFavorites;

    $('usaOnlyToggle').checked = prefs.usaOnly;

    sportSettings();

    $('favorites').textContent = '';

    for (const f of prefs.favorites) {
        const b = el('button', 'chip', '★ ' + f + ' ×');

        b.type = 'button';

        b.onclick = () => {
            prefs.favorites = prefs.favorites.filter(x => x !== f);
            save();
            settings();
        };

        $('favorites').append(b);
    }

    renderTeamPicker();
}

// SCORE POPUP

const scoreDialog = el('dialog');
scoreDialog.id = 'scoreDialog';

document.body.append(scoreDialog);

scoreDialog.addEventListener('close', () => {
    clearTimeout(scoreTimer);
    scoreTimer = null;
    activeGame = null;
    scoreSession++;
});

function scoreTeam(t, showScore) {
    const box = el('div', 'score-team');

    if (!t) return box;

    addLogo(box, t);

    box.append(
        el('div', 'score-team-name', name(t) || 'Team')
    );

    if (showScore) {
        box.append(
            el(
                'div',
                'score-number',
                t.score === null || t.score === undefined
                    ? '—'
                    : String(t.score)
            )
        );
    }

    return box;
}

function renderScore(e, details, error) {
    scoreDialog.textContent = '';

    const top = el('div', 'score-top');

    const close = el('button', 'score-close');

    close.type = 'button';
    close.setAttribute('aria-label', 'Close scoreboard');
    close.onclick = () => scoreDialog.close();

    top.append(
        el('div', 'score-league', name(e.league)),
        close
    );

    scoreDialog.append(top);

    const state = details && details.state || e.state || 'pre';

    function scoreSide(side, scheduled) {
        const live = details && details.teams && details.teams.find(t => t.side === side);
        if (!live) return scheduled;
        if (!scheduled || (live.id && scheduled.id && String(live.id) !== String(scheduled.id)))
            return live;
        return Object.assign({}, scheduled, live, {
            name: live.name || scheduled.name,
            abbreviation: live.abbreviation || scheduled.abbreviation,
            logos: logoUrls(scheduled).concat(logoUrls(live)),
            logo_url: scheduled.logo_url || live.logo_url
        });
    }
    const away = scoreSide('away', e.away_team);
    const home = scoreSide('home', e.home_team);

    const board = el('div', 'score-board');
    if (e.leaderboard) {
        board.style.display = 'block';
        board.append(el('h3', '', e.title));
        const leaders = details && details.leaderboard || e.leaderboard;
        if (state !== 'pre') {
            for (const entry of leaders) {
                board.append(el('div', 'golf-entry', [entry.name, entry.score].join('  ')));
            }
        }
    } else {
        if (e.competition) board.classList.add('tennis-board');
        board.append(
            scoreTeam(away, state !== 'pre'),
            el('div', 'score-vs', state === 'pre' ? 'VS' : '—'),
            scoreTeam(home, state !== 'pre')
        );
    }
    scoreDialog.append(board);

    const status = el(
        'div',
        'score-status',
        state === 'in'
            ? '● LIVE · ' +
              (details && details.status || e.statusDetail || 'In progress')
            : details && details.status ||
              e.statusDetail ||
              'Scheduled'
    );

    if (state === 'in' && !prefs.accent) {
        status.style.color = '#b83e3e';
    }

    scoreDialog.append(status);

    const info = el('div', 'score-info');

    const d = date(e);

    if (e.competition) info.append(el('div', '', e.competition));
    if (!e.leaderboard) info.append(
        el('div', '', d.toLocaleString(undefined, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit'
        }))
    );

    if (e.venue && e.venue.name) {
        info.append(el('div', '', e.venue.name));
    }

    const broadcast = details && details.broadcast || e.broadcast;

    if (broadcast) {
        info.append(el('div', '', 'Watch on: ' + broadcast));
    }

    if (details && details.updatedAt) {
        info.append(
            el('div', '',
                'Score updated ' +
                new Date(details.updatedAt).toLocaleTimeString()
            )
        );
    }

    if (state === 'in') {
        info.append(
            el('div', '', 'Automatically updates every 30 seconds')
        );
    }

    if (error) {
        info.append(
            el('div', '', 'Score unavailable: ' + error)
        );
    }

    scoreDialog.append(info);
}

async function updateScore() {
    if (!activeGame || !scoreDialog.open) return;

    const e = activeGame;
    const session = scoreSession;

    clearTimeout(scoreTimer);

    const parts = String(e.id).split(':');

    const path = e.path || parts[0];
    const id = e.eventId || parts[1];

    if (!path || !id) return;

    let live = e.state === 'in' || e.status === 'live';
    try {
        const v = await getScore(e);
        if (session !== scoreSession || !scoreDialog.open) {
            return;
        }

        renderScore(e, v);

        live = v.state === 'in';

    } catch (error) {
        if (session !== scoreSession || !scoreDialog.open) {
            return;
        }

        renderScore(e, null, error.message);
    }

    if ((live || !completed(e)) && session === scoreSession && scoreDialog.open) {
        const delay = live ? 30000 : Math.max(30000, date(e) - Date.now());
        scoreTimer = setTimeout(updateScore, Math.min(delay, REFRESH));
    }
}

function openScore(e) {
    clearTimeout(scoreTimer);

    activeGame = e;
    scoreSession++;

    renderScore(e);

    if (!scoreDialog.open) {
        scoreDialog.showModal();
    }

    updateScore();
}

scoreDialog.addEventListener('click', event => {
    if (event.target !== scoreDialog) return;

    const bounds = scoreDialog.getBoundingClientRect();

    if (
        event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom
    ) {
        scoreDialog.close();
    }
});

// FETCH SCHEDULE

let retryTimer;
let lastRefresh = 0;
let retryDelay = 30000;

function offlineNotice() {
    $('notice').textContent = data.updatedAt ?
        'Offline · Showing the last saved schedule. Scores may be out of date.' :
        'Offline · Waiting for a connection.';
}

async function refresh() {
    if (busy) return;
    clearTimeout(retryTimer);
    if (!navigator.onLine) {
        offlineNotice();
        render();
        return;
    }
    busy = true;
    try {
        const v = await request('/api/schedule?day=' + day(new Date()), 65000);
        if (!Array.isArray(v.events)) throw Error('Schedule unavailable');
        const ids = new Set(v.events.map(e => e.id));
        for (const [id, score] of recentScores) {
            if (!ids.has(id) || score.at < Date.parse(v.updatedAt)) recentScores.delete(id);
        }
        for (const game of v.events) {
            const last = recentScores.get(game.id);
            if (last) mergeScore(game, last.value);
        }
        data = v;
        lastRefresh = Date.now();
        retryDelay = 30000;
        for (const [url, expires] of failedLogos) {
            if (expires < lastRefresh) failedLogos.delete(url);
        }
        try { localStorage.setItem(KEY + '-cache', JSON.stringify(v)); } catch {}
        $('notice').textContent = v.stale
            ? 'Showing saved schedule.'
            : v.possiblyIncomplete
                ? 'Unavailable leagues: ' + (v.errors || []).map(message => message.split(':')[0]).join(', ')
                : '';
        render();
        if ($('panel').open) sportSettings();
        pollCards();
    } catch (error) {
        $('notice').textContent = 'Could not update. Retrying automatically.' +
            (data.updatedAt ? ' Showing the last saved schedule.' : '');
        render();
        const retry = el('button', '', 'Retry now');
        retry.onclick = refresh;
        $('notice').append(' ', retry);
        retryTimer = setTimeout(refresh, retryDelay);
        retryDelay = Math.min(300000, retryDelay * 2);
    } finally {
        busy = false;
    }
}

window.addEventListener('offline', offlineNotice);
window.addEventListener('online', () => {
    failedLogos.clear();
    refresh();
    if ($('panel').open) loadDirectory();
});
document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    tick();
    if (Date.now() - lastRefresh >= REFRESH) refresh();
    else pollCards();
});

// SETTINGS BUTTONS

$('settings').onclick = () => {
    settings();
    loadDirectory();
    $('panel').showModal();
    $('panel').scrollTop = 0;
};

$('doneBottom').onclick = $('close').onclick = () => {
    $('panel').close();
    pollCards();
};

$('favoriteForm').onsubmit = event => {
    event.preventDefault();

    const t = validFavorite(availableNames());
    if (!t) return;
    prefs.favorites.push(t);
    $('team').value = '';

    save();
    settings();
};

// CLOCK

let lastDay;
function tick() {
    const d = new Date();
    const key = day(d);
    if (lastDay && lastDay !== key) {
        render();
        refresh();
        if (lookup.length) loadDirectory();
    }
    lastDay = key;
    countdown(d);
    dimAt(d);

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
}

// START APPLICATION

applyTheme();
displaySettings();
tick();
render();

refresh();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
setInterval(tick, 10000);
setInterval(pollCards, 30000);
setInterval(refresh, REFRESH);
