export const superLeague = 'soccer/usa.w.usl.1';
export const college = [
    ['basketball/womens-college-basketball', 'Basketball'],
    ['volleyball/womens-college-volleyball', 'Volleyball'],
    ['soccer/usa.ncaa.w.1', 'Soccer'],
    ['baseball/college-softball', 'Softball'],
    ['lacrosse/womens-college-lacrosse', 'Lacrosse'],
    ['hockey/womens-college-hockey', 'Hockey'],
    ['field-hockey/womens-college-field-hockey', 'Field Hockey']
];

const international = [
    ['basketball/womens-olympics-basketball', 'Basketball', 'Olympic Women’s Basketball'],
    ['hockey/olympics-womens-ice-hockey', 'Hockey', 'Olympic Women’s Hockey'],
    ['golf/womens-olympics-golf', 'Golf', 'Olympic Women’s Golf'],
    ['rugby/289237', 'Rugby', 'Women’s Rugby World Cup'],
    ['rugby/283', 'Rugby Sevens', 'Olympic Women’s Rugby Sevens'],
    ['soccer/fifa.shebelieves', 'Soccer', 'HerLENS Cup'],
    ['soccer/fifa.wworldq.uefa', 'Soccer', 'World Cup Qualifying · UEFA'],
    ['soccer/fifa.wwcq.ply', 'Soccer', 'World Cup Qualifying Playoffs'],
    ['soccer/fifa.w.olympics', 'Soccer', 'Olympic Women’s Soccer'],
    ['soccer/fifa.wworld.u17', 'Soccer', 'U-17 Women’s World Cup'],
    ['soccer/concacaf.womens.championship', 'Soccer', 'Concacaf W Championship'],
    ['soccer/concacaf.w.gold', 'Soccer', 'Concacaf W Gold Cup'],
    ['soccer/uefa.weuro', 'Soccer', 'Women’s Euro'],
    ['soccer/uefa.w.nations', 'Soccer', 'Women’s Nations League'],
    ['soccer/caf.w.nations', 'Soccer', 'Women’s Africa Cup of Nations'],
    ['soccer/afc.w.asian.cup', 'Soccer', 'Women’s Asian Cup'],
    ['soccer/conmebol.america.femenina', 'Soccer', 'Copa América Femenina'],
    ['soccer/fifa.friendly.w', 'Soccer', 'International Friendlies'],
    ['soccer/fifa.wwc', 'Soccer', 'Women’s World Cup']
];

export const internationalPaths = new Set(international.map(([path]) => path));

export const leagues = [
    ['basketball/wnba', 'Basketball', 'WNBA'],
    ...college.map(([path, sport]) => [path, sport, 'NCAA Women’s ' + sport]),
    ['soccer/usa.nwsl', 'Soccer', 'NWSL'],
    [superLeague, 'Soccer', 'Gainbridge Super League'],
    ['soccer/eng.w.1', 'Soccer', 'Women’s Super League'],
    ['soccer/uefa.wchampions', 'Soccer', 'Women’s Champions League'],
    ['tennis/wta', 'Tennis', 'WTA'],
    ['golf/lpga', 'Golf', 'LPGA'],
    ['soccer/usa.nwsl.cup', 'Soccer', 'NWSL Challenge Cup'],
    ['soccer/can.w.nsl', 'Soccer', 'Northern Super League'],
    ['soccer/mex.w.1', 'Soccer', 'Liga MX Femenil'],
    ['soccer/esp.w.1', 'Soccer', 'Liga F'],
    ['soccer/fra.w.1', 'Soccer', 'Première Ligue'],
    ['soccer/aus.w.1', 'Soccer', 'A-League Women'],
    ['soccer/ned.w.1', 'Soccer', 'Eredivisie Women'],
    ['soccer/ned.w.knvb_cup', 'Soccer', 'KNVB Women’s Cup'],
    ['soccer/eng.w.fa', 'Soccer', 'Women’s FA Cup'],
    ['soccer/eng.w.league_cup', 'Soccer', 'WSL Players Cup'],
    ['soccer/uefa.wchampions_qual', 'Soccer', 'Champions League Qualifying'],
    ['soccer/uefa.w.europa', 'Soccer', 'Women’s Europa Cup'],
    ['soccer/concacaf.w.champions_cup', 'Soccer', 'Concacaf W Champions Cup'],
    ['soccer/fifa.w.champions_cup', 'Soccer', 'FIFA Women’s Champions Cup'],
    ...international,
    ['hockey/pwhl', 'Hockey', 'PWHL']
];
