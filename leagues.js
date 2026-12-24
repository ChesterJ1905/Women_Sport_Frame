export const superLeague = 'soccer/usa.usl.w';
export const college = [
    ['basketball/womens-college-basketball', 'Basketball'],
    ['volleyball/womens-college-volleyball', 'Volleyball'],
    ['soccer/usa.ncaa.w.1', 'Soccer'],
    ['baseball/college-softball', 'Softball'],
    ['lacrosse/womens-college-lacrosse', 'Lacrosse'],
    ['hockey/womens-college-hockey', 'Hockey'],
    ['field-hockey/womens-college-field-hockey', 'Field Hockey']
];

export const leagues = [
    ['basketball/wnba', 'Basketball', 'WNBA'],
    ...college.map(([path, sport]) => [path, sport, 'NCAA Women’s ' + sport]),
    ['soccer/usa.nwsl', 'Soccer', 'NWSL'],
    [superLeague, 'Soccer', 'Gainbridge Super League'],
    ['soccer/eng.w.1', 'Soccer', 'Women’s Super League'],
    ['soccer/uefa.wchampions', 'Soccer', 'Women’s Champions League'],
    ['soccer/fifa.friendly.w', 'Soccer', 'International Friendlies'],
    ['soccer/fifa.wwc', 'Soccer', 'Women’s World Cup'],
    ['hockey/pwhl', 'Hockey', 'PWHL']
];
