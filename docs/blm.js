/* Live government data. Nothing here ever reports "unclaimed" unless BLM's own count matches what we received. */
(function(){
const CLAIMS='https://nlsdbpubgis.blm.gov/arcgishub/rest/services/HUB/BLM_Natl_MLRS_Mining_Claims_Not_Closed/FeatureServer/0/query';
const CLAIMS_ITEM='https://www.arcgis.com/sharing/rest/content/items/abec5ef96dc8495d9c29a01b30cc04ee?f=json';
const SMA='https://gis.blm.gov/idarcgis/rest/services/lands/BLM_ID_Surface_Management_Agency/MapServer';
const FS='https://apps.fs.usda.gov/arcx/rest/services/EDW/';
const IDWR='https://gis.idwr.idaho.gov/hosting/rest/services/Regulatory/SmallScaleMiningStreams/FeatureServer/0/query';
const NHD='https://hydro.nationalmap.gov/arcgis/rest/services/';
const BLMID='https://gis.blm.gov/idarcgis/rest/services/special_designations/';
let claimsUrl=null;
const TILE=.2, PAD=.012, FRESH=12*3600e3;

/* ---------- storage ---------- */
let dbp;
function db(){return dbp||(dbp=new Promise(res=>{try{const r=indexedDB.open('idahogold',1);
  r.onupgradeneeded=()=>{r.result.createObjectStore('claims');r.result.createObjectStore('tiles')};
  r.onsuccess=()=>res(r.result);r.onerror=()=>res(null)}catch(e){res(null)}}))}
async function idb(store,mode,fn){const d=await db();if(!d)return;return new Promise(res=>{try{const t=d.transaction(store,mode),q=fn(t.objectStore(store));
  let v;if(q)q.onsuccess=()=>v=q.result;t.oncomplete=()=>res(v);t.onerror=t.onabort=()=>res()}catch(e){res()}})}
const get=(s,k)=>idb(s,'readonly',o=>o.get(k)), put=(s,k,v)=>idb(s,'readwrite',o=>o.put(v,k));

/* ---------- network ---------- */
async function post(url,params,ms=25000){
  const body=new URLSearchParams({f:'json',...params});
  let err;for(let i=0;i<2;i++){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);
    try{const r=await fetch(url,{method:'POST',body,signal:c.signal});if(!r.ok)throw Error('HTTP '+r.status);
      const j=await r.json();if(j.error)throw Error(j.error.message||'service error');return j}
    catch(e){err=e;if(navigator.onLine===false)break;await new Promise(r=>setTimeout(r,700))}finally{clearTimeout(t)}}
  throw err}
/* BLM has moved this service before, so if the known address fails, ask the ArcGIS catalog for the current one. */
async function claimsPost(p){
  const u=claimsUrl||CLAIMS;
  try{return await post(u,p)}catch(e){
    if(claimsUrl||navigator.onLine===false)throw e;
    let item;try{item=await (await fetch(CLAIMS_ITEM)).json()}catch(_){throw e}
    if(!/^https:\/\/[\w.-]+\.blm\.gov\//.test(item.url||''))throw e;
    const nu=item.url.replace(/\/$/,'')+'/0/query';if(nu===u)throw e;
    const r=await post(nu,p);claimsUrl=nu;return r}}

/* ---------- claims ---------- */
async function box(w,s,e,n,depth=0){
  const g={where:'1=1',geometry:[w,s,e,n].join(','),geometryType:'esriGeometryEnvelope',inSR:4326,spatialRel:'esriSpatialRelIntersects'};
  const [c,d]=await Promise.all([claimsPost({...g,returnCountOnly:true}),
    claimsPost({...g,outSR:4326,outFields:'OBJECTID,CSE_NR,CSE_NAME,BLM_PROD,CSE_DISP',geometryPrecision:5,maxAllowableOffset:.00005})]);
  if(typeof c.count!=='number'||!Array.isArray(d.features))throw Error('bad answer from BLM');
  if(d.features.length===c.count&&!d.exceededTransferLimit)
    return d.features.map(f=>({id:f.attributes.OBJECTID,nr:f.attributes.CSE_NR,nm:f.attributes.CSE_NAME,ty:f.attributes.BLM_PROD||'',st:f.attributes.CSE_DISP||'',r:f.geometry&&f.geometry.rings||[]}));
  if(depth>=4)throw Error('incomplete answer from BLM');
  const mx=(w+e)/2,my=(s+n)/2,q=await Promise.all([box(w,s,mx,my,depth+1),box(mx,s,e,my,depth+1),box(w,my,mx,n,depth+1),box(mx,my,e,n,depth+1)]);
  const m=new Map();q.flat().forEach(x=>m.set(x.id,x));return [...m.values()]}
const keyOf=(la,lo)=>Math.floor(la/TILE+1e-9)+','+Math.floor(lo/TILE+1e-9);
const mem=new Map(),busy=new Map();
async function tile(key,{force=false,maxAge=FRESH}={}){
  let c=mem.get(key)||await get('claims',key);if(c)mem.set(key,c);
  if(c&&!force&&Date.now()-c.t<maxAge)return c;
  if(busy.has(key))return busy.get(key);
  const p=(async()=>{const [y,x]=key.split(',').map(Number);
    try{const cl=await box(x*TILE-PAD,y*TILE-PAD,(x+1)*TILE+PAD,(y+1)*TILE+PAD),v={t:Date.now(),cl};mem.set(key,v);await put('claims',key,v);return v}
    catch(e){if(c)return {...c,old:true};throw e}finally{busy.delete(key)}})();
  busy.set(key,p);return p}

/* metres from a point to a claim outline; 0 when inside */
function distTo(rings,la,lo){const kx=111320*Math.cos(la*Math.PI/180),ky=110574;let inside=false,b=Infinity;
  for(const r of rings)for(let i=0,j=r.length-1;i<r.length;j=i++){
    const ax=(r[j][0]-lo)*kx,ay=(r[j][1]-la)*ky,bx=(r[i][0]-lo)*kx,by=(r[i][1]-la)*ky;
    if((ay>0)!==(by>0)&&0<(bx-ax)*(-ay)/(by-ay)+ax)inside=!inside;
    const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/l)):0;
    b=Math.min(b,Math.hypot(ax+t*dx,ay+t*dy))}
  return inside?0:b}
/* open: nothing within 1/4 mile. near: claim 0.1 to 1/4 mile off. claimed: on it or within 0.1 mile. */
const ON=160,NEAR=402,REACH=800;
function judge(cl,la,lo){const h=[];for(const c of cl){const d=c.r.length?distTo(c.r,la,lo):Infinity;if(d<REACH)h.push({...c,d})}
  h.sort((a,b)=>a.d-b.d);const d=h.length?h[0].d:REACH;return {s:d<ON?'claimed':d<NEAR?'near':'open',d,hits:h}}
async function claimsAt(la,lo,o){const t=await tile(keyOf(la,lo),o);return {...judge(t.cl,la,lo),t:t.t,old:!!t.old}}

/* ---------- everything else about a point ---------- */
const A=j=>(j.features||[]).map(f=>f.attributes);
function pathDist(g,la,lo){const kx=111320*Math.cos(la*Math.PI/180),ky=110574;let b=Infinity;
  for(const p of (g&&g.paths)||[])for(let i=1;i<p.length;i++){const ax=(p[i-1][0]-lo)*kx,ay=(p[i-1][1]-la)*ky,dx=(p[i][0]-lo)*kx-ax,dy=(p[i][1]-la)*ky-ay,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/l)):0;b=Math.min(b,Math.hypot(ax+t*dx,ay+t*dy))}
  return b}
function closedRiver(la,lo,st,huc){
  if(huc==='17010304'&&st!=='Saint Maries River')return 'the St. Joe River drainage';
  if(huc==='17060304')return 'the Middle Fork Clearwater drainage';
  const R={'Lochsa River':1,'Selway River':1,'Middle Fork Salmon River':1,'Middle Fork Clearwater River':1,'South Fork Salmon River':la>45,
    'Salmon River':(la>45.25&&lo>-114.75&&lo<-113.97)||(lo<-116.28&&la>45.7),'Payette River':1,'North Fork Payette River':la<44.45,
    'South Fork Boise River':lo<-115.44,'Middle Fork Boise River':lo<-115.43,'Boise River':1,'Upper Priest River':1,'Henrys Fork':1,
    'Snake River':(lo>-116.7&&lo<-115.45&&la<43.6)||la>44.8};
  return R[st]?'this stretch of the '+st:null}
async function inspect(la,lo,o){
  const pt={geometry:lo+','+la,geometryType:'esriGeometryPoint',inSR:4326,spatialRel:'esriSpatialRelIntersects',returnGeometry:false};
  const near=m=>({...pt,returnGeometry:true,outSR:4326,distance:m,units:'esriSRUnit_Meter'});
  const jobs={
    claims:claimsAt(la,lo,o),
    own:post(SMA+'/0/query',{...pt,outFields:'AGNCY_NAME'}).then(j=>A(j).map(x=>x.AGNCY_NAME)),
    wild:Promise.all([post(FS+'EDW_Wilderness_01/MapServer/0/query',{...pt,outFields:'wildernessname'}),post(BLMID+'BLM_ID_NLCS_Wilderness_Area/MapServer/0/query',{...pt,outFields:'NLCS_NAME'})]).then(([a,b])=>[...A(a).map(x=>x.wildernessname),...A(b).map(x=>x.NLCS_NAME)]),
    special:Promise.all([post(FS+'EDW_OtherNationalDesignatedArea_01/MapServer/0/query',{...pt,outFields:'fullname'}),post(BLMID+'BLM_ID_NLCS_National_Monuments_and_National_Conservation_Areas/MapServer/0/query',{...pt,outFields:'NLCS_NAME'})]).then(([a,b])=>[...A(a).map(x=>x.fullname),...A(b).map(x=>x.NLCS_NAME)]),
    wd:post(FS+'EDW_Withdrawal_01/MapServer/0/query',{...pt,outFields:'casename,withdrawal_purpose'}).then(A),
    stream:post(NHD+'nhd/MapServer/6/query',{...near(800),where:'gnis_name IS NOT NULL',outFields:'gnis_name'}).then(j=>j.features.map(f=>({n:f.attributes.gnis_name,d:pathDist(f.geometry,la,lo)})).sort((a,b)=>a.d-b.d)),
    huc:post(NHD+'wbd/MapServer/4/query',{...pt,outFields:'huc8'}).then(j=>(A(j)[0]||{}).huc8),
    season:post(IDWR,{...near(250),outFields:'SEASON,SeasonType'}).then(j=>{const f=j.features.map(f=>({s:f.attributes.SEASON,t:f.attributes.SeasonType,d:pathDist(f.geometry,la,lo)})).sort((a,b)=>a.d-b.d)[0];return f||null})
  };
  /* land facts change slowly, so a failed lookup can fall back on the last good answer for this exact point */
  const out={la,lo,failed:[],saved:0},ck='pt:'+la+','+lo,last=await get('claims',ck)||{v:{}};
  await Promise.all(Object.entries(jobs).map(async([k,p])=>{try{out[k]=await p}catch(e){
    if(k!=='claims'&&k in last.v){out[k]=last.v[k];out.saved=last.t}else{out[k]=undefined;out.failed.push(k)}}}));
  if(!out.saved&&!out.failed.length){const v={...out};delete v.claims;await put('claims',ck,{t:Date.now(),v})}
  return out}
const POWER=/POWER ?SITE|PSC|PHOSPHATE|IDAHO POWER|SNAKE RIVER PROJECT/i;
const NAMES={claims:'mining claims',own:'land ownership',wild:'wilderness',special:'special areas',wd:'withdrawals',stream:'stream name',huc:'drainage',season:'stream rules'};
function verdict(x){
  const L=[],o=x.own||[],c=x.claims,st=x.stream||[];
  const river=x.stream&&(closedRiver(x.la,x.lo,st[0]&&st[0].d<400?st[0].n:null,x.huc)||st.filter(s=>s.d<200).map(s=>closedRiver(x.la,x.lo,s.n,x.huc)).find(Boolean));
  const mustFail=x.failed.filter(k=>k!=='season');
  if(c&&c.s==='claimed'){const n=c.hits.filter(h=>h.d<ON).length;return {k:'bad',t:c.d===0?'Claimed':'Claim within 500 feet',m:`${n} claim${n>1?'s':''} on file with BLM ${c.d===0?(n>1?'cover':'covers'):(n>1?'sit':'sits')+' right beside'} this point. You need the claim owner's permission to pan here.`}}
  if(o.includes('PRIVATE'))return {k:'bad',t:'Private land',m:'BLM maps this as private. You need the landowner\'s permission.'};
  if(river)return {k:'bad',t:'Closed river',m:`Idaho closes ${river} to mining, and that can include hand tools. Pick another spot.`};
  if(mustFail.length)return {k:'unk',t:'Check not finished',m:`No answer on: ${mustFail.map(k=>NAMES[k]).join(', ')}. Don't treat this as open until the check finishes.`};
  if(o.some(a=>['IR','BIA','NPS','MIL','DOE','NWR'].includes(a)))return {k:'bad',t:'Off limits',m:'This is reservation, park, refuge or other restricted land.'};
  if(x.wild.length)return {k:'ask',t:'Wilderness',m:`This is inside the ${x.wild[0]}. New mining is barred. Ask the ranger district before you pan.`};
  if(x.special.length)return {k:'ask',t:'Special rules apply',m:`This is inside the ${x.special[0]}. Ask the local ranger or BLM office before you pan.`};
  const w=x.wd.find(w=>!POWER.test(w.casename||''));
  if(w)return {k:'ask',t:'Withdrawn land',m:`This parcel is set aside (${w.withdrawal_purpose||w.casename}). Ask the ranger district first.`};
  if(o.length!==1||!['USFS','BLM'].includes(o[0]))return {k:'ask',t:'Not BLM or Forest land',m:o.some(a=>/STATE|HSTRCWTR/.test(a||''))?'This is state land or a state riverbed. Ask the Idaho Department of Lands: (208) 334-0200.':'Another agency manages this land. Ask them before you pan.'};
  if(c.old)return {k:'unk',t:'No claim when last checked',m:'BLM can\'t be reached right now. This is from '+new Date(c.t).toLocaleDateString([],{month:'long',day:'numeric',year:'numeric'})+'. Check again when you have signal.'};
  if(c.s==='near')return {k:'ok',t:'No claim here, but one is close',m:`The nearest claim on file is about ${ft(c.d)} away. Know exactly where you are.`};
  return {k:'ok',t:'No claim on file here',m:`${o[0]==='BLM'?'BLM':'National Forest'} land with no claim mapped within ${c.d>=REACH?'half a mile':ft(c.d)}.`}}
const ft=m=>m<402?Math.round(m*3.28084/50)*50+' feet':(m/1609.34).toFixed(2).replace(/0$/,'')+' miles';
async function newest(){const j=await claimsPost({where:'1=1',geometry:'-117.25,41.98,-111.04,49.01',geometryType:'esriGeometryEnvelope',inSR:4326,outStatistics:JSON.stringify([{statisticType:'max',onStatisticField:'Modified',outStatisticFieldName:'m'}])});return A(j)[0].m}
window.BLM={tile,keyOf,claimsAt,judge,inspect,verdict,newest,ft,get,put,idb,TILE,FRESH,REACH,SMA,mem};
})();
