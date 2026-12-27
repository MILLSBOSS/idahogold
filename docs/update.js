/* Tells people when a new version is out and installs it from inside the app.
   iPhone/Android app: gets the newest GitHub release, checks its fingerprint, then switches to it. If the new
   version fails to start, the updater goes back to the last one that worked.
   Website / Home Screen version: compares with the copy on the site and reloads. */
(function(){
const REPO='MILLSBOSS/idahogold',C=window.Capacitor,native=!!(C&&C.isNativePlatform&&C.isNativePlatform());
const U=native?C.registerPlugin('CapacitorUpdater'):null,bar=document.getElementById('upd');
let last=0,found=null,busy=false,snooze=0;
const newer=(a,b)=>{a=a.split('.').map(Number);b=b.split('.').map(Number);for(let i=0;i<3;i++)if((a[i]||0)!==(b[i]||0))return (a[i]||0)>(b[i]||0);return false};
const parse=t=>{const m=/window\.APP=(\{.*\});/.exec(t);if(!m)throw Error('bad version file');return JSON.parse(m[1])};
async function text(u){const r=await fetch(u,{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);return r.text()}
async function latest(){
  if(!native)return parse(await text('version.js?t='+Date.now()));
  const r=JSON.parse(await text('https://api.github.com/repos/'+REPO+'/releases/latest'));
  const a=(r.assets||[]).find(x=>x.name==='IdahoGold-web.zip');if(!a||!/^v\d+\.\d+\.\d+$/.test(r.tag_name))return null;
  const i=parse(await text(`https://raw.githubusercontent.com/${REPO}/${r.tag_name}/docs/version.js`));
  return {...i,url:a.browser_download_url,sum:/^sha256:[0-9a-f]{64}$/.test(a.digest||'')?a.digest.slice(7):null}}
/* returns 'new', 'current' or 'error' */
async function check(manual){
  if(busy)return 'busy';if(!manual&&Date.now()-last<3600e3)return 'skipped';
  try{const n=await latest();last=Date.now();found=n&&newer(n.v,APP.v)?n:null;if(manual)snooze=0;draw();return found?'new':'current'}catch(e){return 'error'}}
function draw(msg){
  if(!found||(!msg&&Date.now()<snooze)){bar.hidden=true;return}
  const re=native&&(found.native>APP.native||!found.sum);bar.hidden=false;bar.textContent='';
  const d=document.createElement('div'),b=document.createElement('b'),p=document.createElement('p');
  b.textContent=msg||'Update available: version '+found.v;p.textContent=re?'This one needs a new install file, set up the same way as the first time.':found.notes||'';d.append(b,p);bar.append(d);
  if(busy)return;
  const go=document.createElement('button');go.className='go';go.textContent=re?'Get file':'Update';
  go.onclick=re?()=>window.open('https://github.com/'+REPO+'/releases/latest','_blank'):install;
  const no=document.createElement('button');no.textContent='Later';no.onclick=()=>{snooze=Date.now()+12*3600e3;draw()};bar.append(no,go)}
async function install(){
  if(busy)return;busy=true;draw('Updating to '+found.v);
  try{
    if(native){const l=await U.addListener('download',e=>{const b=bar.querySelector('b');if(b&&e&&e.percent!=null)b.textContent='Updating: '+Math.round(e.percent)+'%'});
      const n=await U.download({url:found.url,version:found.v,checksum:found.sum});if(l&&l.remove)l.remove();await U.set({id:n.id})}
    else{const f=['./','index.html','manifest.json',...[...document.querySelectorAll('script[src],link[rel=stylesheet]')].map(e=>e.getAttribute('src')||e.getAttribute('href'))];
      const r=await Promise.all(f.map(u=>fetch(u,{cache:'reload'})));if(r.some(x=>!x.ok))throw Error('download');location.reload()}
  }catch(e){console.error('update failed',e);busy=false;draw('The update didn\'t finish. Your app still works.')}}
/* the app calls this once it has started properly; without it the updater goes back to the previous version */
function ready(){if(U)U.notifyAppReady().catch(()=>{});setTimeout(()=>check(),2500)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
window.UPD={check,ready,install};
})();

localStorage.setItem('ig.saved',JSON.stringify([{n:'KEEPME',la:45,lo:-115}]));setInterval(()=>{const b=document.querySelector('#upd .go');if(b&&b.textContent==='Update'&&!window.__t){window.__t=1;console.log('TAPPING UPDATE');setTimeout(()=>b.click(),9000)}},500);
