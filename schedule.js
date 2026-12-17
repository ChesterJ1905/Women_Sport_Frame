const BASE = 'https://watchwomenssports.com/api';
const TTL = 6 * 60 * 60 * 1000;
let cached, expires = 0, pending;
function day(offset) {
  const d = new Date(Date.now() + offset * 86400000);
  return new Intl.DateTimeFormat('en-CA', {timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
}
async function request(path) {
  const r = await fetch(BASE + path, {headers:process.env.WWS_API_KEY ? {'X-API-Key':process.env.WWS_API_KEY} : {}, signal:AbortSignal.timeout(15000)});
  if (!r.ok) throw new Error(`Sports API returned ${r.status}`);
  return r.json();
}
function array(body, key) {
  const a = [body, body?.[key], body?.data, body?.data?.[key], body?.results].find(Array.isArray);
  if (!a) throw new Error(`Unexpected ${key} response`);
  return a;
}
async function load() {
  const batches = await Promise.all(Array.from({length:7},(_,i)=>request(`/events?start=${day(i)}&end=${day(i)}&limit=500`).then(b=>array(b,'events'))));
  const events = [...new Map(batches.flat().map(e=>[e.id || e.slug || `${e.title}-${e.event_date}`,e])).values()];
  let sports;
  try { sports = array(await request('/sports'),'sports'); } catch { sports = cached?.sports || []; }
  return {events,sports,updatedAt:new Date().toISOString(), possiblyIncomplete:batches.some(b=>b.length>=500)};
}
export default async function handler(req,res) {
  if(req.method !== 'GET') return res.status(405).json({error:'Method not allowed'});
  try {
    if (!cached || Date.now() >= expires) {
      if (!pending) pending = load().then(data=>{cached=data;expires=Date.now()+TTL;}).finally(()=>{pending=null;});
      await pending;
    }
    res.setHeader('Cache-Control','public, max-age=300');
    res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage=21600, stale-while-revalidate=600');
    return res.status(200).json(cached);
  } catch(e) {
    res.setHeader('Cache-Control','public, max-age=300');
    res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage=1800');
    if(cached) return res.status(200).json({...cached,stale:true});
    return res.status(502).json({error:e.message});
  }
}
