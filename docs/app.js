(function(){
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls={get(k,d){try{const v=localStorage.getItem('ig.'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('ig.'+k,JSON.stringify(v))}catch(e){}}};
const SITES=window.SITES,AREAS=window.AREAS,byId=new Map(SITES.map(s=>[s.i,s])),PUB=SITES.filter(s=>!s.r);
const WHY={private:'Private land',wild:'Wilderness',other:'State or other land',nra:'Recreation area rules',river:'Closed river',withdrawn:'Withdrawn land',nca:'Conservation area',dry:'No stream close by'};
const OWN={USFS:'National Forest',BLM:'BLM land'};
const S={tab:'best',county:'',sort:'gold',status:new Map(),checked:0,fails:0,done:0,total:0,loading:false,newest:ls.get('newest',null),me:null};
const isNative=!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
const geo=isNative?window.Capacitor.registerPlugin('Geolocation'):null;
const isAndroid=/android/i.test(navigator.userAgent),isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(/mac/i.test(navigator.platform)&&navigator.maxTouchPoints>1);
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
let deferred=null;
const steps=()=>deferred?'<button class="inst" data-a="install">Install app</button>':isAndroid?(/firefox/i.test(navigator.userAgent)?'Tap the menu, then <b>Install</b>.':'In Chrome, tap the menu at the top right, then <b>Add to Home screen</b> or <b>Install app</b>.'):isIOS?'In Safari, tap the Share button, then <b>Add to Home Screen</b>.':'Open this page on your phone, in Safari on iPhone or Chrome on Android, to add it to your Home Screen.';
const instHTML=()=>isNative||standalone()||ls.get('noinst',false)?'':`<div class="instbox"><div><b>Put Idaho Gold on your Home Screen</b><p>${steps()}</p></div><button class="link" data-a="noinst">Not now</button></div>`;
const mi=m=>m/1609.34,dist=(a,b,c,d)=>Math.hypot((a-c)*110574,(b-d)*111320*Math.cos(a*Math.PI/180));
const away=s=>S.me?mi(dist(S.me.la,S.me.lo,s.a,s.o)):null;
const miles=n=>n<10?n.toFixed(1)+' mi':Math.round(n)+' mi';
function when(t){if(!t)return 'never';const d=new Date(t),n=new Date(),h=d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
  return d.toDateString()===n.toDateString()?'today at '+h:d.toLocaleDateString([],{month:'short',day:'numeric'})+' at '+h}
let tt;function toast(m){const e=$('#toast');e.textContent=m;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),3200)}
const nuggets=g=>`<span class="nug" role="img" aria-label="Gold record ${g} of 5">${[1,2,3,4,5].map(i=>`<i class="${i<=g?'on':''}"></i>`).join('')}</span>`;

/* ---------- live claim refresh for every public spot ---------- */
async function refresh(force){
  if(S.loading)return;S.loading=true;S.fails=0;
  const groups=new Map();PUB.forEach(s=>{const k=BLM.keyOf(s.a,s.o);groups.has(k)?groups.get(k).push(s):groups.set(k,[s])});
  const q=[...groups],before=ls.get('status',{}),oldest=[];S.total=q.length;S.done=0;paintBar();
  const work=async()=>{while(q.length){const [k,ss]=q.shift();
    try{const t=await BLM.tile(k,{force});if(t.old)S.fails++;oldest.push(t.t);
      ss.forEach(s=>{const j=BLM.judge(t.cl,s.a,s.o);S.status.set(s.i,{s:j.s,d:j.d,t:t.t,old:!!t.old||Date.now()-t.t>48*3600e3})})}
    catch(e){S.fails++;ss.forEach(s=>S.status.delete(s.i))}
    S.done++;paintBar();if(S.done%12===0)paintLists()}};
  await Promise.all([work(),work(),work(),work(),work()]);
  S.checked=oldest.length?Math.min(...oldest):0;S.loading=false;
  /* what changed since last time */
  const now={},log=ls.get('changes',[]);S.status.forEach((v,k)=>{if(v.old)return;const s=v.s==='claimed'?1:0;now[k]=s;if(k in before&&before[k]!==s)log.unshift({i:k,c:s,t:Date.now()})});
  ls.set('status',{...before,...now});ls.set('changes',log.filter(c=>Date.now()-c.t<30*864e5).slice(0,60));
  BLM.newest().then(n=>{S.newest=n;ls.set('newest',n);paintBar()}).catch(()=>{});
  paintLists();paintBar();if(map)drawSites()}
function barHTML(){
  if(S.loading)return `<div class="bar"><b>Checking claims with BLM</b><span>${S.done} of ${S.total} areas</span><progress max="${S.total}" value="${S.done}"></progress></div>`;
  if(!S.checked)return `<div class="bar warn"><b>Couldn't reach BLM</b><span>No claim data yet. Connect and try again.</span><button data-a="refresh">Try again</button></div>`;
  return `<div class="bar ${S.fails?'warn':''}"><b>${S.fails?'Some areas didn\'t update':'Checked '+when(S.checked)}</b><span>${S.fails?'Those spots stay hidden or marked until BLM answers.':S.newest?'Newest BLM change: '+new Date(S.newest).toLocaleDateString([],{month:'short',day:'numeric',year:'numeric'}):'Live from BLM'}</span><button data-a="refresh">Refresh</button></div>`}
function paintBar(){$$('.barslot').forEach(e=>e.innerHTML=barHTML())}

/* ---------- lists ---------- */
function pill(s){
  if(s.r)return `<span class="pill ${s.r==='private'||s.r==='river'?'bad':'ask'}">${WHY[s.r]}</span>`;
  const v=S.status.get(s.i);if(!v)return `<span class="pill unk">${S.loading?'Checking':'Not checked'}</span>`;
  if(v.old)return '<span class="pill unk">Old data</span>';
  return v.s==='claimed'?'<span class="pill bad">Claimed</span>':v.s==='near'?'<span class="pill near">Claim close by</span>':'<span class="pill ok">Unclaimed</span>'}
function row(s){const a=away(s);return `<button class="row" data-site="${s.i}"><span class="rt"><b>${esc(s.n)}</b><small>${esc(s.s||'Stream not named')}, ${esc(s.c)} Co.${a!=null?' · '+miles(a):''}</small></span><span class="rr">${pill(s)}${nuggets(s.g)}</span></button>`}
function areaStats(a){const m=SITES.filter(s=>s.z===a.id),p=m.filter(s=>!s.r),k=p.filter(s=>S.status.has(s.i)&&!S.status.get(s.i).old);
  return {m,p,known:k.length,open:k.filter(s=>S.status.get(s.i).s!=='claimed').length,cl:k.filter(s=>S.status.get(s.i).s==='claimed').length}}
function vBest(){
  $('#v-best').innerHTML=`<header><h1>Best Spots</h1><p>Idaho's proven placer gold country</p></header>${instHTML()}<div class="barslot">${barHTML()}</div>
  <div class="cards">${AREAS.map(a=>{const x=areaStats(a),d=S.me?mi(dist(S.me.la,S.me.lo,a.a,a.o)):null;return `<button class="card" data-area="${a.id}"><h2>${esc(a.n)}</h2><p class="sub">${esc(a.c)} County${d!=null?' · '+miles(d):''}${a.f?' · '+esc(a.f):''}</p><p>${esc(a.t)}</p>${split(x)}</button>`}).join('')}</div>
  <p class="foot">Spots come from U.S. Geological Survey placer gold records. Distances are straight-line.</p>`}
function split(x){const rest=x.m.length-x.open-x.cl;const w=n=>n?`style="flex:${n}"`:'hidden';
  if(S.loading&&x.known<x.p.length)return `<div class="split" aria-hidden="true"><i class="r" style="flex:1"></i></div><p class="key"><span>Checking claims on ${x.m.length} spots</span></p>`;
  return `<div class="split" aria-hidden="true"><i class="o" ${w(x.open)}></i><i class="c" ${w(x.cl)}></i><i class="r" ${w(rest)}></i></div><p class="key"><span class="o">${x.open} unclaimed</span><span class="c">${x.cl} claimed</span><span class="r">${rest} ${x.known<x.p.length?'restricted or unchecked':'private or restricted'}</span></p>`}
function vOpen(){
  const cs=[...new Set(PUB.map(s=>s.c))].sort();
  let L=PUB.filter(s=>{const v=S.status.get(s.i);return v&&!v.old&&v.s!=='claimed'&&(!S.county||s.c===S.county)});
  const f={gold:(a,b)=>b.g-a.g||S.status.get(b.i).d-S.status.get(a.i).d||a.n.localeCompare(b.n),near:(a,b)=>(away(a)??0)-(away(b)??0),clear:(a,b)=>S.status.get(b.i).d-S.status.get(a.i).d||b.g-a.g};
  L.sort(f[S.sort]);const open=L.filter(s=>S.status.get(s.i).s==='open'),near=L.filter(s=>S.status.get(s.i).s==='near');
  const ch=ls.get('changes',[]).filter(c=>byId.has(c.i));
  $('#v-open').innerHTML=`<header><h1>Unclaimed</h1><p>Gold spots on BLM and National Forest land with no claim on file</p></header><div class="barslot">${barHTML()}</div>
  <div class="filters"><label>Sort<select id="f-sort"><option value="gold">Best gold record</option><option value="near">Closest to me</option><option value="clear">Farthest from claims</option></select></label>
  <label>County<select id="f-county"><option value="">All counties</option>${cs.map(c=>`<option>${esc(c)}</option>`).join('')}</select></label></div>
  ${ch.length?`<details class="changes"><summary>${ch.length} change${ch.length>1?'s':''} in the last 30 days</summary>${ch.map(c=>`<button class="chg" data-site="${c.i}"><b>${esc(byId.get(c.i).n)}</b> ${c.c?'was claimed':'opened up'}<small>${when(c.t)}</small></button>`).join('')}</details>`:''}
  ${open.length?`<h3>${open.length} clear by a quarter mile or more</h3><div class="list">${open.map(row).join('')}</div>`:`<p class="empty">${S.loading?'Checking spots with BLM. They show up here as they clear.':S.checked?'No clear spots match. Try another county.':'Nothing to show until BLM answers.'}</p>`}
  ${near.length?`<h3>${near.length} with a claim close by</h3><p class="note">No claim on the spot itself, but one sits within a quarter mile. Check the map before you dig.</p><div class="list">${near.map(row).join('')}</div>`:''}
  <p class="foot">Names come from old mining records, so a spot called "Claims" here isn't an active claim. "Unclaimed" means BLM has no claim mapped there. New claims can take up to 90 days to reach BLM, so look for posted stakes and notices when you arrive.</p>`;
  $('#f-sort').value=S.sort;$('#f-county').value=S.county}
function vSaved(){
  const L=ls.get('saved',[]);
  $('#v-saved').innerHTML=`<header><h1>Saved</h1><p>Save a spot with its map so it works without signal</p></header>${L.length?`<div class="list">${L.map((x,i)=>`<button class="row" data-saved="${i}"><span class="rt"><b>${esc(x.n)}</b><small>${esc(x.sub||'')}</small></span><span class="rr"><span class="pill ${({ok:'ok',bad:'bad',ask:'ask'})[x.k]||'unk'}">${esc(x.t||'Not checked')}</span><small>${x.when?'Checked '+when(x.when):''}</small></span></button>`).join('')}</div>`:'<p class="empty">Nothing saved yet. Open any spot and tap Save for offline before you leave home.</p>'}`}
const paintLists=()=>{if(S.tab==='best')keep('#v-best',vBest);if(S.tab==='open')keep('#v-open',vOpen)};
function keep(q,f){const e=$(q),y=e.scrollTop,o=$('details',e)?.open,a=document.activeElement;if(a&&a.tagName==='SELECT'&&e.contains(a))return;f();if(o&&$('details',e))$('details',e).open=true;e.scrollTop=y}
function vRules(){$('#v-rules').innerHTML=`<header><h1>Rules</h1><p>Panning basics for Idaho, from the state's 2026 instructions</p></header><div class="prose">
<h3>What you can do without a permit</h3><p>On public land you can use a pan, shovel, rocker or unpowered sluice without a state water permit, if you stay under these limits:</p>
<ul><li>A quarter cubic yard of streambed material an hour</li><li>One third of the stream's width</li><li>Five people working the same area</li></ul>
<h3>What you can't do</h3><ul><li><b>Pan someone's claim without their permission.</b> The gold there belongs to the claim owner.</li><li>Pan private land without the owner's permission.</li><li>Mine the St. Joe, Middle Fork Clearwater or Middle Fork Salmon rivers in any form.</li><li>Use hand tools on river stretches the state has withdrawn. The app flags the ones on the state's list.</li></ul>
<h3>Motors change everything</h3><p>Dredges, powered sluices and highbankers need a state Letter Permit, an open stream and an open season. Any stream not listed as open is closed to them. The South Fork Clearwater, McCoy Creek and the Mores Creek area need extra paperwork.</p>
<h3>How far to trust this app</h3><ul><li>BLM usually maps a claim to the quarter section, not to its exact stakes. Real edges can differ.</li><li>Some claims can't be mapped at all, and new ones can take up to 90 days to show up.</li><li>USGS gold locations are historical and can be off by several hundred feet.</li><li>A gold record means gold was found there. It doesn't promise any is left.</li></ul>
<p>Posted stakes and notices on the ground always win over the map.</p>
<h3>Who to ask</h3><ul class="links"><li><a href="tel:+12083734000">BLM Idaho, claims: (208) 373-4000</a></li><li><a href="tel:+12083340200">Idaho Dept. of Lands, riverbeds: (208) 334-0200</a></li><li><a target="_blank" rel="noopener" href="https://idwr.idaho.gov/streams/">State stream rules and permits</a></li><li><a target="_blank" rel="noopener" href="https://reports.blm.gov/reports/MLRS">BLM claim records</a></li></ul>
${isNative||standalone()?'':`<h3>Put this on your phone</h3><p>${steps()}</p>`}<h3>App version</h3><p>You have version ${esc(APP.v)}. The app looks for updates when you open it.</p><button class="inst" data-a="upcheck">Check for updates</button><h3>Where the data comes from</h3><p>Claims: BLM Mineral and Land Records System, live. Land ownership: BLM Idaho. Wilderness and withdrawals: U.S. Forest Service and BLM. Gold records: USGS Mineral Resources Data System. Stream seasons: Idaho Department of Water Resources. Maps: USGS.</p><p class="note">This app isn't made or endorsed by any government agency.</p></div>`}

/* ---------- map ---------- */
let map,topo,own,claimLayer,siteLayer,pin,meDot;const opts={claims:true,own:false,sites:true,...ls.get('layers',{})};
const Cached=L.TileLayer.extend({createTile(c,done){const i=document.createElement('img');i.alt='';const u=this.getTileUrl(c),k=`${c.z}/${c.x}/${c.y}`;
  const show=b=>{const o=URL.createObjectURL(b);i.onload=()=>{URL.revokeObjectURL(o);done(null,i)};i.onerror=()=>done(Error('tile'),i);i.src=o};
  BLM.get('tiles',k).then(b=>b?show(b):fetch(u).then(r=>{if(!r.ok)throw Error(r.status);return r.blob()}).then(b=>{show(b);BLM.put('tiles',k,b)})).catch(e=>done(e,i));return i}});
const TOPO='https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}';
const mkTopo=()=>new Cached(TOPO,{maxNativeZoom:16,maxZoom:18,attribution:'USGS'});
const Sma=L.TileLayer.extend({getTileUrl(c){const n=2**c.z,W=20037508.342789244,s=2*W/n,x=-W+c.x*s,y=W-c.y*s;return BLM.SMA+`/export?bbox=${x},${y-s},${x+s},${y}&bboxSR=3857&imageSR=3857&size=256,256&format=png32&transparent=true&f=image`}});
const COL={ok:'#0f8a4f',near:'#c77700',bad:'#c0301c',mut:'#6d7b78'};
const claimStyle=c=>/placer/i.test(c.ty)?{color:'#c0301c',weight:1.5,fillColor:'#c0301c',fillOpacity:.26}:{color:'#7a3f9d',weight:1,fillColor:'#7a3f9d',fillOpacity:.14};
function claimPolys(cl,g){cl.forEach(c=>{if(c.r.length)L.polygon(c.r.map(r=>r.map(p=>[p[1],p[0]])),{...claimStyle(c),interactive:false}).addTo(g)})}
function initMap(){
  map=L.map('map',{zoomControl:false,preferCanvas:true,attributionControl:true}).fitBounds([[42,-117.2],[48.9,-111.1]]);
  map.attributionControl.setPrefix(false);topo=mkTopo().addTo(map);own=new Sma('',{opacity:.38,maxZoom:18,minZoom:7});
  claimLayer=L.layerGroup().addTo(map);siteLayer=L.layerGroup();L.control.scale({metric:false,position:'bottomleft'}).addTo(map);
  if(opts.own)own.addTo(map);if(opts.sites)siteLayer.addTo(map);
  map.on('moveend',drawClaims);map.on('click',e=>checkPoint(e.latlng.lat,e.latlng.lng));map.on('zoomend',drawSites);drawSites();drawClaims()}
function drawSites(){if(!map)return;siteLayer.clearLayers();const z=map.getZoom();
  SITES.forEach(s=>{const v=S.status.get(s.i),k=s.r?'mut':!v||v.old?'mut':v.s==='claimed'?'bad':v.s==='near'?'near':'ok';
    L.circleMarker([s.a,s.o],{radius:(z<8?3.500:z<11?6:9)-(s.r?1:0),color:'#fff',weight:z<8?.8:2,fillColor:COL[k],fillOpacity:s.r?.75:1,bubblingMouseEvents:false}).on('click',()=>openSite(s)).addTo(siteLayer)})}
let seq=0;async function drawClaims(){
  const msg=$('#mapmsg'),my=++seq;if(!opts.claims){claimLayer.clearLayers();msg.textContent='';return}
  if(map.getZoom()<11){claimLayer.clearLayers();msg.textContent='Zoom in to see claims';return}
  const b=map.getBounds(),T=BLM.TILE,keys=[];for(let y=Math.floor(b.getSouth()/T);y<=Math.floor(b.getNorth()/T);y++)for(let x=Math.floor(b.getWest()/T);x<=Math.floor(b.getEast()/T);x++)keys.push(y+','+x);
  msg.textContent='Loading claims';const r=await Promise.allSettled(keys.map(k=>BLM.tile(k)));if(my!==seq)return;
  claimLayer.clearLayers();const m=new Map();let bad=0,old=0;r.forEach(p=>{if(p.status==='fulfilled'){p.value.cl.forEach(c=>m.set(c.id,c));if(p.value.old)old++}else bad++});
  claimPolys([...m.values()],claimLayer);msg.textContent=bad?'Some claims here didn\'t load. Don\'t rely on blank areas.':old?'Showing saved claims from an earlier check':''}
function layersPanel(){const e=$('#layers');e.hidden=!e.hidden;e.innerHTML=`<label><input type="checkbox" data-l="claims" ${opts.claims?'checked':''}>Mining claims</label><p class="leg"><i style="background:#c0301c"></i>Placer <i style="background:#7a3f9d"></i>Lode and other</p><label><input type="checkbox" data-l="sites" ${opts.sites?'checked':''}>Gold spots</label><p class="leg"><i class="dot" style="background:${COL.ok}"></i>Open <i class="dot" style="background:${COL.near}"></i>Claim close <i class="dot" style="background:${COL.bad}"></i>Claimed <i class="dot" style="background:${COL.mut}"></i>Other</p><label><input type="checkbox" data-l="own" ${opts.own?'checked':''}>Land ownership</label><p class="leg">Green is National Forest, yellow is BLM, blue is state, white is private.</p>`}
async function locate(){const G=geo;
  if(G){try{const p=await G.getCurrentPosition({enableHighAccuracy:true,timeout:20000,maximumAge:15000});return S.me={la:p.coords.latitude,lo:p.coords.longitude,acc:p.coords.accuracy}}
    catch(e){throw Error(/denied|permission|disabled/i.test(e.message||'')?'Location is off for this app. Turn it on in your phone\'s settings.':'Couldn\'t get your location. Try again with a clear view of the sky.')}}
  return new Promise((res,rej)=>{if(!navigator.geolocation)return rej(Error('Location isn\'t available on this phone.'));
  navigator.geolocation.getCurrentPosition(p=>{S.me={la:p.coords.latitude,lo:p.coords.longitude,acc:p.coords.accuracy};res(S.me)},e=>rej(Error(e.code===1?'Location is off for this app. Turn it on in your phone\'s settings.':'Couldn\'t get your location. Try again with a clear view of the sky.')),{enableHighAccuracy:true,timeout:20000,maximumAge:15000})})}
function showMe(){if(!map)return;if(meDot)meDot.remove();meDot=L.layerGroup([L.circle([S.me.la,S.me.lo],{radius:S.me.acc,color:'#1769d1',weight:1,fillOpacity:.12,interactive:false}),L.circleMarker([S.me.la,S.me.lo],{radius:8,color:'#fff',weight:3,fillColor:'#1769d1',fillOpacity:1,interactive:false})]).addTo(map)}
function setPin(la,lo){if(!map)return;if(pin)pin.remove();pin=L.circleMarker([la,lo],{radius:11,color:'#10201c',weight:3,fill:false,interactive:false}).addTo(map)}

/* ---------- detail sheet ---------- */
let mini,cur;const sheet=$('#sheet');
function closeSheet(){sheet.hidden=true;sheet.innerHTML='';if(mini){mini.remove();mini=null}cur=null}
function open(html){if(mini){mini.remove();mini=null}sheet.innerHTML=`<div class="grab"><button data-a="close" class="x">Close</button></div><div class="in">${html}</div>`;sheet.hidden=false;sheet.scrollTop=0;$('.x',sheet).focus({preventScroll:true})}
function openSite(s){show({n:s.n,sub:`${s.s||'Stream not named'}, ${s.c} County`,la:s.a,lo:s.o,site:s.i})}
function checkPoint(la,lo,n){setPin(la,lo);show({n:n||'Dropped pin',sub:`${la.toFixed(5)}, ${lo.toFixed(5)}`,la:+la.toFixed(6),lo:+lo.toFixed(6)})}
async function show(p,force){
  cur=p;const s=p.site&&byId.get(p.site);
  open(`<h1>${esc(p.n)}</h1><p class="sub">${esc(p.sub)}</p><div id="vd" class="vd unk"><b>Checking live records</b><p>Claims, ownership, closures and stream rules.</p></div><div id="mini"></div>
  <div class="acts"><a class="primary" target="_blank" rel="noopener" href="${isAndroid?'https://www.google.com/maps/dir/?api=1&destination=':'https://maps.apple.com/?daddr='}${p.la},${p.lo}">Directions</a><button data-a="save">${isSaved(p)?'Unsave':'Save for offline'}</button></div>
  <div id="cl"></div><dl>${s?`<dt>Gold record</dt><dd>${nuggets(s.g)} ${s.p?'Past producer':'Recorded find'}${s.y?', '+s.y:''}</dd><dt>Other gold sites within 3 miles</dt><dd>${s.k}</dd>${s.al.length?`<dt>Also recorded here</dt><dd>${s.al.map(esc).join(', ')}</dd>`:''}`:''}<dt>Coordinates</dt><dd><button class="link" data-a="copy">${p.la}, ${p.lo}</button></dd><span id="more"></span></dl>
  ${s?`<p class="foot">The gold score counts past production and how many other placer sites are nearby. <a target="_blank" rel="noopener" href="https://mrdata.usgs.gov/mrds/show-mrds.php?dep_id=${s.i}">USGS record</a></p>`:''}`);
  mini=L.map('mini',{zoomControl:false,attributionControl:false,preferCanvas:true,dragging:true,scrollWheelZoom:false}).setView([p.la,p.lo],14);mkTopo().addTo(mini);const cg=L.layerGroup().addTo(mini);
  L.circleMarker([p.la,p.lo],{radius:9,color:'#fff',weight:3,fillColor:'#10201c',fillOpacity:1}).addTo(mini);
  const x=await BLM.inspect(p.la,p.lo,{maxAge:force?0:3600e3,force});if(cur!==p)return;
  const v=BLM.verdict(x);p.last=v;p.when=x.claims?x.claims.t:null;
  $('#vd').className='vd '+v.k;$('#vd').innerHTML=`<b>${esc(v.t)}</b><p>${esc(v.m)}</p>${x.saved?`<p>Land and closure details are from your saved check on ${new Date(x.saved).toLocaleDateString([],{month:'short',day:'numeric'})}.</p>`:''}<small>${x.claims?'Claims checked '+when(x.claims.t):'Claims not checked'} <button class="link" data-a="recheck">Check again</button></small>`;
  const t=BLM.mem.get(BLM.keyOf(p.la,p.lo));if(t&&mini)claimPolys(t.cl,cg);
  const h=x.claims?x.claims.hits.slice(0,8):[];
  $('#cl').innerHTML=h.length?`<h3>${x.claims.hits.length} claim${x.claims.hits.length>1?'s':''} within half a mile</h3><div class="claims">${h.map(c=>`<div><b>${esc(c.nm||'Unnamed claim')}</b><span>${c.d===0?'On this point':BLM.ft(c.d)}</span><small>${esc(c.nr)} · ${esc(c.ty)} · ${esc(c.st)}</small></div>`).join('')}</div>`:'';
  const o=x.own&&x.own[0],st=x.stream&&x.stream[0];
  $('#more').outerHTML=`<dt>Land</dt><dd>${x.own?esc(OWN[o]||({PRIVATE:'Private',STATE:'State land',HSTRCWTR:'River or lake bed'})[o]||o||'Unknown'):'Not checked'}</dd><dt>Nearest named stream</dt><dd>${st?esc(st.n)+', '+BLM.ft(st.d)+' away':x.stream?'None within half a mile':'Not checked'}</dd><dt>Powered equipment</dt><dd>${x.season===undefined?'Not checked':x.season?esc(x.season.s)+'. Permit needed.':'Not on the state\'s open list, so treat it as closed. This is for motors, not hand panning.'}</dd>`;
  const sv=ls.get('saved',[]),i=sv.findIndex(q=>q.la===p.la&&q.lo===p.lo);if(i>=0){Object.assign(sv[i],{k:v.k,t:v.t,when:p.when});ls.set('saved',sv);if(S.tab==='saved')vSaved()}}
const isSaved=p=>ls.get('saved',[]).some(q=>q.la===p.la&&q.lo===p.lo);
async function toggleSave(p,btn){
  let L0=ls.get('saved',[]);if(isSaved(p)){ls.set('saved',L0.filter(q=>!(q.la===p.la&&q.lo===p.lo)));btn.textContent='Save for offline';toast('Removed');if(S.tab==='saved')vSaved();return}
  L0.unshift({n:p.n,sub:p.sub,la:p.la,lo:p.lo,site:p.site,k:p.last&&p.last.k,t:p.last&&p.last.t,when:p.when});ls.set('saved',L0);if(S.tab==='saved')vSaved();
  const jobs=[];for(let z=11;z<=16;z++){const r=z<14?1:z===14?1:z===15?2:3,n=2**z,x=Math.floor((p.lo+180)/360*n),a=p.la*Math.PI/180,y=Math.floor((1-Math.asinh(Math.tan(a))/Math.PI)/2*n);for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)jobs.push([z,x+i,y+j])}
  const all=jobs.length;let ok=0,n=0;btn.disabled=true;const w=async()=>{while(jobs.length){const [z,x,y]=jobs.shift(),k=`${z}/${x}/${y}`;
    try{if(!await BLM.get('tiles',k)){const r=await fetch(TOPO.replace('{z}',z).replace('{x}',x).replace('{y}',y));if(!r.ok)throw 0;await BLM.put('tiles',k,await r.blob())}ok++}catch(e){}
    n++;btn.textContent=`Saving map ${Math.round(n/all*100)}%`}};
  await Promise.all([w(),w(),w(),w(),w(),w()]);btn.disabled=false;btn.textContent='Unsave';toast(ok===all?'Saved with its map for offline use':'Saved, but part of the map didn\'t download')}
function openArea(id){const a=AREAS.find(x=>x.id===id),x=areaStats(a),rk=s=>s.r?3:!S.status.has(s.i)?2:({open:0,near:1,claimed:2})[S.status.get(s.i).s];
  x.m.sort((p,q)=>rk(p)-rk(q)||q.g-p.g);cur=null;
  open(`<h1>${esc(a.n)}</h1><p class="sub">${esc(a.c)} County${a.f?' · '+esc(a.f):''}</p><p>${esc(a.t)}</p>${split(x)}<div class="acts"><button class="primary" data-a="areamap" data-id="${id}">See on map</button></div><h3>${x.m.length} recorded gold spots</h3><div class="list">${x.m.map(row).join('')}</div>`)}

/* ---------- wiring ---------- */
const V={best:vBest,open:vOpen,saved:vSaved,rules:vRules};
function go(t){S.tab=t;closeSheet();$$('.view').forEach(e=>e.classList.toggle('on',e.id==='v-'+t));$$('#tabs button').forEach(b=>b.setAttribute('aria-current',b.dataset.t===t?'page':'false'));
  if(t==='map'){if(!map)initMap();else map.invalidateSize()}else V[t]()}
$('#tabs').onclick=e=>{const b=e.target.closest('button');if(b)go(b.dataset.t)};
document.addEventListener('click',e=>{const b=e.target.closest('[data-site],[data-area],[data-saved],[data-a]');if(!b)return;
  if(b.dataset.site)return openSite(byId.get(b.dataset.site));if(b.dataset.area)return openArea(b.dataset.area);
  if(b.dataset.saved)return show({...ls.get('saved',[])[+b.dataset.saved]});
  const a=b.dataset.a;if(a==='close')closeSheet();if(a==='refresh')refresh(true);if(a==='upcheck'){b.disabled=true;UPD.check(true).then(r=>{b.disabled=false;toast(r==='new'?'Update available. Tap Update below.':r==='current'?'You have the newest version':r==='error'?'Couldn\'t check. Try again with signal.':'Already updating')})}if(a==='noinst'){ls.set('noinst',true);vBest()}if(a==='install'&&deferred){deferred.prompt();deferred=null}if(a==='recheck'&&cur)show(cur,true);if(a==='save'&&cur)toggleSave(cur,b);
  if(a==='copy'&&cur)(navigator.clipboard?navigator.clipboard.writeText(cur.la+', '+cur.lo):Promise.reject()).then(()=>toast('Coordinates copied'),()=>toast('Couldn\'t copy'));
  if(a==='areamap'){const x=AREAS.find(q=>q.id===b.dataset.id);go('map');map.setView([x.a,x.o],11)}});
document.addEventListener('change',async e=>{const t=e.target;if(t.id==='f-county'){S.county=t.value;t.blur();vOpen()}
  if(t.id==='f-sort'){S.sort=t.value;t.blur();if(S.sort==='near'&&!S.me){try{await locate()}catch(x){S.sort='gold';toast(x.message)}}vOpen()}
  if(t.dataset.l){opts[t.dataset.l]=t.checked;ls.set('layers',opts);if(t.dataset.l==='own')t.checked?own.addTo(map):own.remove();if(t.dataset.l==='sites')t.checked?siteLayer.addTo(map):siteLayer.remove();if(t.dataset.l==='claims')drawClaims()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSheet()});
$('#b-layers').onclick=layersPanel;
$('#b-loc').onclick=()=>locate().then(m=>{showMe();map.setView([m.la,m.lo],14)}).catch(e=>toast(e.message));
$('#b-check').onclick=async()=>{const b=$('#b-check');b.disabled=true;b.textContent='Finding you';try{const m=await locate();showMe();map.setView([m.la,m.lo],15);checkPoint(m.la,m.lo,'Where you are now')}catch(e){toast(e.message)}b.disabled=false;b.textContent='Am I on a claim?'};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-S.checked>BLM.FRESH)refresh()});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;if(S.tab==='best')keep('#v-best',vBest)});
window.addEventListener('appinstalled',()=>{deferred=null;ls.set('noinst',true);if(S.tab==='best')vBest();toast('Installed on your Home Screen')});
window.addEventListener('online',()=>{if(S.fails||!S.checked)refresh()});
go('best');refresh();UPD.ready();
if('serviceWorker'in navigator&&location.protocol==='https:'&&!isNative)navigator.serviceWorker.register('sw.js').catch(()=>{});
window.__S=S;
})();
