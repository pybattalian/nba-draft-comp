// Rebuilds the POOL block in index.html (every player's stats, for the Trade machine tab).
// Usage, from the repo root: node tools/update_pool.js <YYYY-MM-DD stats run to> [file-or-folder ...]
// Reads rows of the form  Rk|Player|Team|Pos|G|PTS|TRB|AST|STL|BLK  (optional |TRADED at the end) from the given text files,
// or, if none are given, from this machine's Claude session logs (the fetched rows land there, so nobody retypes them).
// Writes nothing unless the result passes the checks.
const fs=require('fs'),path=require('path'),os=require('os');
const [asOf,...src]=process.argv.slice(2);
const die=m=>{console.error('POOL NOT CHANGED: '+m);process.exit(1)};
if(!/^\d{4}-\d\d-\d\d$/.test(asOf||''))die('give the date the stats run to, YYYY-MM-DD');
const P=new Map(),conf=new Set();
const line=l=>{const m=l.trim().match(/^(\d+)\|([^|]+)\|([A-Z]{3})\|([A-Z-]+)\|(\d+)\|([\d.]+)\|([\d.]+)\|([\d.]+)\|([\d.]+)\|([\d.]+)(\|TRADED)?$/);
  if(!m)return;const v=JSON.stringify(m.slice(2,11));if(P.has(+m[1])&&P.get(+m[1])!==v)conf.add(+m[1]);P.set(+m[1],v);};
const walk=o=>{if(typeof o==='string')o.split('\n').forEach(line);else if(o&&typeof o==='object')Object.values(o).forEach(walk);};
const read=f=>{if(!fs.existsSync(f))die('no such file: '+f);if(fs.statSync(f).isDirectory())return fs.readdirSync(f).forEach(x=>read(path.join(f,x)));
  if(f.endsWith('.jsonl'))fs.readFileSync(f,'utf8').split('\n').forEach(l=>{try{walk(JSON.parse(l))}catch(e){}});else if(/\.(txt|md|csv|psv)$/.test(f))walk(fs.readFileSync(f,'utf8'));};
(src.length?src:[path.join(os.homedir(),'.claude/projects')]).forEach(read);
if(conf.size)die('two different versions of ranks '+[...conf].slice(0,20).join(', ')+' (fetches from different days?). Put one clean set in a text file and pass it in.');
const max=Math.max(0,...P.keys()),gaps=[];for(let i=1;i<=max;i++)if(!P.has(i))gaps.push(i);
if(gaps.length)die('missing ranks '+gaps.slice(0,40).join(', '));
if(max<400)die('only '+max+' players found');
const fix={BRK:'BKN',CHO:'CHA',PHO:'PHX'},out={};
for(let i=1;i<=max;i++){const [n,t,pos,...v]=JSON.parse(P.get(i));if(out[n])die('duplicate player '+n);out[n]=[fix[t]||t,pos,...v.map(Number)];}
let h=fs.readFileSync('index.html','utf8');
const L=JSON.parse(h.match(/^const LIVE_DATA=(.*);$/m)[1]),old=h.match(/^const POOL=(.*);$/m);if(!old)die('no POOL line in index.html');
const was=JSON.parse(old[1]);if(asOf<was.asOf)die('older than what is there ('+was.asOf+')');
if(max<Object.keys(was.p).length-5)die('fewer players than before ('+max+' vs '+Object.keys(was.p).length+')');
for(const n in out)if(!L.teams[out[n][0]])die('unknown team '+out[n][0]+' for '+n);
for(const n in L.players)if(!out[n])die('drafted player missing: '+n);
for(const n in L.players)if(out[n][0]!==L.players[n].team)console.log('CHECK team:',n,'POOL',out[n][0],'LIVE_DATA',L.players[n].team);
h=h.replace(old[0],()=>'const POOL='+JSON.stringify({asOf,p:out})+';');fs.writeFileSync('index.html',h);
console.log('POOL updated: '+max+' players, stats to '+asOf);
