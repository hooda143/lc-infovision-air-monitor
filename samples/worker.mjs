const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
export function validateReading(x,now=Date.now()) {
  if(!x || x.sensorModel!=='ZH10-VHT') throw new Error('Unsupported sensor model');
  if(typeof x.measuredAtUtc!=='string'||!/(Z|[+-]00:00)$/.test(x.measuredAtUtc)) throw new Error('UTC measurement timestamp required');
  const ms=Date.parse(x.measuredAtUtc);
  if(!Number.isFinite(ms)||ms>now+60000||ms<now-86400000) throw new Error('Measurement timestamp out of range');
  for(const k of ['pm25UgM3','pm10UgM3']) if(typeof x[k]!=='number'||!Number.isFinite(x[k])||x[k]<0||x[k]>65535) throw new Error('Invalid particulate measurement');
  const extra={};
  for(const [k,min,max] of [['pm1UgM3',0,65535],['temperatureC',-40,125],['humidityPercent',0,100],['humidityRaw',0,65535],['vocRaw',0,65535]]) {
    const v=x[k];if(v!=null&&(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max))throw new Error('Invalid '+k);extra[k]=v??null;
  }
  return {...extra,measuredAtUtc:new Date(ms).toISOString(),ms,pm25UgM3:x.pm25UgM3,pm10UgM3:x.pm10UgM3,sensorModel:x.sensorModel};
}
function shape(r){return {measuredAtUtc:r.measured_at,pm25UgM3:r.pm25,pm10UgM3:r.pm10,sensorModel:r.sensor_model,receivedAtUtc:r.received_at,pm1UgM3:r.pm1??null,temperatureC:r.temperature_c??null,humidityPercent:r.humidity_percent??null,humidityRaw:r.humidity_raw??null,vocRaw:r.voc_raw??null};}
export function health(reading,now=Date.now()) {return !reading?'waiting':now-Date.parse(reading.measuredAtUtc)>90000?'offline':'live';}
async function authenticated(request,env) {
  if(!env.INGEST_TOKEN) return false;
  const incoming=request.headers.get('Authorization')||'';
  const enc=new TextEncoder();
  const [a,b]=await Promise.all([incoming,'Bearer '+env.INGEST_TOKEN].map(v=>crypto.subtle.digest('SHA-256',enc.encode(v))));
  const aa=new Uint8Array(a),bb=new Uint8Array(b);let diff=0;for(let i=0;i<aa.length;i++)diff|=aa[i]^bb[i];return diff===0;
}
export default {async fetch(request,env) {
  const url=new URL(request.url);
  if(!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
  try {
    if(url.pathname==='/api/readings/ingest') {
      if(request.method!=='POST') return reply({error:'Method not allowed'},405);
      if(!await authenticated(request,env)) return reply({error:'Unauthorized'},401);
      if(!request.headers.get('Content-Type')?.includes('application/json'))return reply({error:'JSON required'},415);
      if(Number(request.headers.get('Content-Length'))>2048)return reply({error:'Body too large'},413);
      const body=await request.text();if(body.length>2048)return reply({error:'Body too large'},413);
      let x;try{x=validateReading(JSON.parse(body));}catch(e){return reply({error:e.message},400);}
      const now=new Date().toISOString();
      await env.DB.batch([
        env.DB.prepare('INSERT OR IGNORE INTO readings(measured_at,measured_ms,pm25,pm10,sensor_model,received_at,pm1,temperature_c,humidity_percent,humidity_raw,voc_raw) SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE ? > COALESCE((SELECT MAX(measured_ms) FROM readings),0)').bind(x.measuredAtUtc,x.ms,x.pm25UgM3,x.pm10UgM3,x.sensorModel,now,x.pm1UgM3,x.temperatureC,x.humidityPercent,x.humidityRaw,x.vocRaw,x.ms),
        env.DB.prepare('DELETE FROM readings WHERE measured_ms < ?').bind(Date.now()-30*86400000)
      ]);
      return reply({accepted:true,measuredAtUtc:x.measuredAtUtc});
    }
    if(request.method!=='GET')return reply({error:'Method not allowed'},405);
    if(url.pathname==='/api/readings/latest') {
      const r=await env.DB.prepare('SELECT * FROM readings ORDER BY measured_ms DESC LIMIT 1').first();
      const reading=r?shape(r):null;
      return reply({status:health(reading),serverTimeUtc:new Date().toISOString(),staleAfterSeconds:90,reading});
    }
    if(url.pathname==='/api/readings/history') {
      const result=await env.DB.prepare('SELECT * FROM readings WHERE measured_ms >= ? ORDER BY measured_ms DESC LIMIT 120').bind(Date.now()-1800000).all();
      return reply({readings:result.results.reverse().map(shape)});
    }
    return reply({error:'Not found'},404);
  }catch{return reply({error:'Sensor service unavailable'},503);}
}};
