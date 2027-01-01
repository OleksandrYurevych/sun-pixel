
'use strict';
const W=24,H=17,T=32,canvas=document.getElementById('world'),ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.scale(2,2);
const $=id=>document.getElementById(id),key='sun-pixel-save-v1';
let lang='ru',s,notice='start';try{lang=localStorage.getItem('sun-pixel-lang')||'ru'}catch(e){}if(!words[lang])lang='ru';$('lang').value=lang;
const tr=k=>words[lang][k]||k,rand=n=>Math.floor(Math.random()*n),dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),inside=(x,y)=>x>=0&&y>=0&&x<W&&y<H;
// Original procedural audio; no external files, no autoplay before a gesture.
let audioSettings={enabled:true,music:true,sfx:true,volume:35};
try{const a=JSON.parse(localStorage.getItem('sun-pixel-audio-v1'));if(a&&typeof a==='object'){for(const k of ['enabled','music','sfx'])if(typeof a[k]==='boolean')audioSettings[k]=a[k];if(Number.isFinite(a.volume))audioSettings.volume=Math.min(100,Math.max(0,a.volume))}}catch(e){}
let audioCtx=null,masterAudio=null,musicBus=null,sfxBus=null,audioTimer=null,audioStep=0,audioRegion='',nextNote=0,audioActivated=false,audioFailed=false;
const audioTracks={
 ruins:{notes:[50,57,60,57,53,60,62,57,48,55,60,55,50,57,65,60],beat:.53,type:'triangle'},
 ice:{notes:[57,64,69,72,64,67,69,76,55,62,67,74,57,64,69,72],beat:.61,type:'sine'},
 fire:{notes:[45,45,52,48,43,43,50,46,45,52,57,52,41,48,53,48],beat:.36,type:'triangle'},
 forest:{notes:[55,62,67,71,64,67,72,67,60,67,72,76,62,69,74,71],beat:.5,type:'sine'},
 shadowRealm:{notes:[47,54,58,54,46,53,57,53,45,52,56,52,47,54,59,58],beat:.66,type:'triangle'},
 boss:{notes:[43,43,50,46,43,55,50,46,42,42,49,45,43,50,55,50],beat:.32,type:'triangle'}
};
function audioSave(){try{localStorage.setItem('sun-pixel-audio-v1',JSON.stringify(audioSettings))}catch(e){}}
function audioUI(){
 $('audioToggle').textContent=audioSettings.enabled&&!audioFailed?'🔊':'🔇';
 $('audioToggle').title=tr(audioFailed?'audioUnavailable':audioSettings.enabled?'audioOff':'audioOn');
 $('audioToggle').setAttribute('aria-label',$('audioToggle').title);
 $('audioToggle').setAttribute('aria-pressed',String(audioSettings.enabled&&!audioFailed));
 $('musicToggle').checked=audioSettings.music;$('sfxToggle').checked=audioSettings.sfx;$('audioVolume').value=String(audioSettings.volume);
 $('musicLabel').textContent=tr('music');$('sfxLabel').textContent=tr('soundEffects');$('volumeLabel').textContent=tr('volume');
 $('audioVolume').setAttribute('aria-label',tr('volume'));
}
function applyAudio(){
 if(!audioCtx)return;const t=audioCtx.currentTime;
 masterAudio.gain.setTargetAtTime(audioSettings.enabled&&!document.hidden?audioSettings.volume/100:0,t,.025);
 musicBus.gain.setTargetAtTime(audioSettings.music?1:0,t,.03);
 sfxBus.gain.setTargetAtTime(audioSettings.sfx?1:0,t,.02);
}
function audioUnlock(){
 if(!audioSettings.enabled||audioFailed||document.hidden)return;
 try{
  if(!audioCtx){
   const AC=window.AudioContext||window.webkitAudioContext;if(!AC){audioFailed=true;audioUI();return}
   audioCtx=new AC();masterAudio=audioCtx.createGain();musicBus=audioCtx.createGain();sfxBus=audioCtx.createGain();
   masterAudio.gain.value=0;musicBus.connect(masterAudio);sfxBus.connect(masterAudio);masterAudio.connect(audioCtx.destination);
  }
  audioActivated=true;applyAudio();
  if(audioCtx.state==='suspended'||audioCtx.state==='interrupted'){const p=audioCtx.resume();if(p&&p.catch)p.catch(()=>{})}
  if(audioTimer===null)audioTimer=setInterval(musicTick,100);
 }catch(e){audioFailed=true;audioUI()}
}
function tone(bus,f,dur,vol,type='sine',offset=0,end=f){
 if(!audioCtx||audioCtx.state!=='running'||document.hidden)return;
 try{const t=audioCtx.currentTime+Math.max(0,offset),o=audioCtx.createOscillator(),g=audioCtx.createGain();
 o.type=type;o.frequency.setValueAtTime(Math.max(24,f),t);o.frequency.exponentialRampToValueAtTime(Math.max(24,end),t+dur);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,vol),t+Math.min(.018,dur*.2));g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 o.connect(g);g.connect(bus);o.onended=()=>{o.disconnect();g.disconnect()};o.start(t);o.stop(t+dur+.025)
 }catch(e){}
}
function midi(n){return 440*Math.pow(2,(n-69)/12)}
function musicTick(){
 if(!audioCtx||audioCtx.state!=='running'||!audioSettings.enabled||!audioSettings.music||document.hidden||!s||s.hero.hp<=0){nextNote=0;return}
 const id=bossAlive()&&isVisible(bossAlive().x,bossAlive().y)?'boss':regionId(s.depth),m=audioTracks[id],now=audioCtx.currentTime;
 if(audioRegion!==id||nextNote<now-.3){audioRegion=id;audioStep=0;nextNote=now+.05}
 if(nextNote===0)nextNote=now+.05;
 if(nextNote<now+.14){const n=m.notes[audioStep%m.notes.length],dt=Math.max(0,nextNote-now);
  tone(musicBus,midi(n),m.beat*.9,.045,m.type,dt);
  if(audioStep%4===0){tone(musicBus,midi(n-12),m.beat*2.7,.035,'sine',dt);tone(musicBus,midi(n+7),m.beat*1.8,.014,'sine',dt)}
  audioStep++;nextNote+=m.beat;
 }
}
function sound(id,weapon){
 if(!audioActivated||!audioSettings.enabled||!audioSettings.sfx||!audioCtx||audioCtx.state!=='running'||document.hidden)return;
 const t=(f,d,v,k='triangle',o=0,end=f)=>tone(sfxBus,f,d,v,k,o,end);
 switch(id){
  case 'step':t(100,.055,.035,'triangle',0,55);break;
  case 'hit':{const f={sword:510,axe:250,spear:620,mace:135,staff:390,bow:680,dagger:790}[weapon]||400;t(f,.11,.10,'sawtooth',0,f*.42);t(95,.07,.07,'triangle',.035,45);break}
  case 'coin':t(880,.10,.08,'sine');t(1320,.16,.06,'sine',.075);break;
  case 'door':t(110,.20,.08,'triangle',0,52);t(250,.08,.06,'square',.10,170);break;
  case 'chest':t(140,.13,.06,'triangle',0,70);[60,64,67,72].forEach((n,i)=>t(midi(n),.22,.055,'triangle',.12+i*.07));break;
  case 'magic':t(330,.26,.07,'sine',0,990);t(660,.3,.035,'triangle',.08,1320);break;
  case 'heal':t(440,.15,.06,'sine',0,660);t(880,.22,.06,'sine',.09);break;
  case 'hurt':t(150,.16,.09,'triangle',0,60);break;
  case 'trap':t(170,.23,.08,'sawtooth',0,48);break;
  case 'level': [60,64,67,72].forEach((n,i)=>t(midi(n),.24,.07,'triangle',i*.09));break;
  case 'boss': [48,55,60,64,67,72].forEach((n,i)=>t(midi(n),.4,.065,'triangle',i*.10));break;
  case 'warning':t(110,.25,.07,'square',0,165);t(110,.22,.06,'triangle',.25,80);break;
  case 'down': [67,64,60,55].forEach((n,i)=>t(midi(n),.24,.045,'sine',i*.08));break;
  case 'wolf':t(220,.16,.06,'triangle',0,370);t(330,.12,.035,'triangle',.13,220);break;
  case 'click':t(520,.065,.04,'sine',0,340);break;
  case 'dead': [55,51,47,43].forEach((n,i)=>t(midi(n),.38,.06,'triangle',i*.18));break;
 }
}
function setupAudio(){
 audioUI();
 // Both touch and keyboard gestures unlock audio on mobile and desktop.
 document.addEventListener('pointerdown',audioUnlock);document.addEventListener('keydown',audioUnlock);
 document.addEventListener('click',audioUnlock);
 $('audioToggle').onclick=()=>{audioSettings.enabled=!audioSettings.enabled;if(audioSettings.enabled)audioUnlock();applyAudio();audioSave();audioUI()};
 $('musicToggle').onchange=()=>{audioSettings.music=$('musicToggle').checked;nextNote=0;applyAudio();audioSave()};
 $('sfxToggle').onchange=()=>{audioSettings.sfx=$('sfxToggle').checked;applyAudio();audioSave()};
 $('audioVolume').oninput=()=>{audioSettings.volume=Math.max(0,Math.min(100,Number($('audioVolume').value)||0));applyAudio();audioSave()};
 document.addEventListener('visibilitychange',()=>{nextNote=0;applyAudio();if(audioCtx&&document.hidden&&audioCtx.state==='running'){const p=audioCtx.suspend();if(p&&p.catch)p.catch(()=>{})}else if(audioActivated&&audioSettings.enabled)audioUnlock()});
}
function build(depth=1,p=null,classId='knight'){const map=Array.from({length:H},()=>Array(W).fill(1)),rooms=[];for(let i=0;i<130&&rooms.length<8;i++){let w=3+rand(4),h=3+rand(3),x=1+rand(W-w-2),y=1+rand(H-h-2);if(rooms.some(r=>x<r.x+r.w+1&&x+w+1>r.x&&y<r.y+r.h+1&&y+h+1>r.y))continue;const r={x,y,w,h,cx:x+Math.floor(w/2),cy:y+Math.floor(h/2)};for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)map[yy][xx]=0;if(rooms.length){let a=rooms[rooms.length-1];for(let xx=Math.min(a.cx,r.cx);xx<=Math.max(a.cx,r.cx);xx++)map[a.cy][xx]=0;for(let yy=Math.min(a.cy,r.cy);yy<=Math.max(a.cy,r.cy);yy++)map[yy][r.cx]=0}rooms.push(r)}if(rooms.length<2)return build(depth,p,classId);let first=rooms[0],last=rooms[rooms.length-1],hero={x:first.cx,y:first.cy,hp:p?p.hp:classSpec(classId).hp,max:p?p.max:classSpec(classId).hp,gold:p?p.gold:0,pot:p?p.pot:2,classId:p?p.classId:classId,run:p&&p.run?{...p.run}:null,story:p&&p.story?JSON.parse(JSON.stringify(p.story)):null,talents:p?{...p.talents}:{},cooldown:p?p.cooldown:0,guard:p?p.guard:0,weapon:p?p.weapon:classSpec(classId).weapon,level:p?p.level:1,xp:p?p.xp:0,str:p?p.str:classSpec(classId).str,sat:p?p.sat:100,food:p?p.food:2,keys:0,bosses:p?p.bosses:0,materials:p?{...p.materials}:null,upgrades:p?{...p.upgrades}:null,wolf:p&&p.wolf?{...p.wolf}:null,gear:p?JSON.parse(JSON.stringify(p.gear)):null,rarities:p?{...p.rarities}:{},artifacts:p&&p.artifacts?[...p.artifacts]:[],artifact:p?p.artifact:null,armor:p?p.armor:'leather',magic:p?{...p.magic}:{might:1,antidote:1,sunScroll:0,wardScroll:0,venom:0},effects:p?{...p.effects}:{might:0,ward:0,poison:0}};let stairs={x:last.cx,y:last.cy};let free=[];for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(!map[y][x]&&dist({x,y},hero)>3&&dist({x,y},stairs)>0)free.push({x,y});function take(){return free.splice(rand(free.length),1)[0]}let enemies=[],items=[];for(let i=0;i<Math.min(3+depth,10)&&free.length;i++)enemies.push({...take(),hp:Math.min(2+depth,8),kind:i%2});for(let i=0;i<6&&free.length;i++)items.push({...take(),kind:i%3===0?'potion':'coin'});for(let i=0;i<3&&free.length;i++)items.push({...take(),kind:'food'});const floor={map,hero,stairs,enemies,items,depth,turn:0,seen:Array(W*H).fill(false),foodVersion:1};decorateFloor(floor);decorateMagic(floor);decorateGear(floor);decorateMonsters(floor);decorateWolf(floor);decorateAlchemy(floor);decorateRegion(floor);normalizeTalents(hero);normalizeRun(hero);normalizeStory(hero);decorateSecret(floor);ensureSafePassages(floor);return floor}
// Generation: place the key on the accessible side of a locked corridor.
function reachableTiles(f,blocked=null){
 const start=f.hero.y*W+f.hero.x,seen=new Set([start]),q=[start];
 for(let i=0;i<q.length;i++){
   const x=q[i]%W,y=Math.floor(q[i]/W);
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
     const nx=x+dx,ny=y+dy,k=ny*W+nx;
     if(!inside(nx,ny)||f.map[ny][nx]||seen.has(k)||(blocked&&blocked.x===nx&&blocked.y===ny))continue;
     seen.add(k);q.push(k);
   }
 }return seen;
}
// Validate a safe route through the dungeon without changing its layout.
function safeFloorReach(f,blocked){
 const start=f.hero.y*W+f.hero.x,seen=new Set([start]),queue=[start];
 for(let i=0;i<queue.length;i++){
  const x=queue[i]%W,y=Math.floor(queue[i]/W);
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const nx=x+dx,ny=y+dy,k=ny*W+nx;
   if(!inside(nx,ny)||f.map[ny][nx]||blocked.has(k)||seen.has(k))continue;
   seen.add(k);queue.push(k);
  }
 }return seen;
}
function ensureSafePassages(f){
 if(f.passageVersion===1)return;
 const hazards=[...(f.traps||[]),...(f.regionTiles||[]).filter(t=>t.kind!=='spring')].filter(t=>!t.spent);
 const cell=a=>a.y*W+a.x;
 const gate=f.doors.find(d=>!d.open),key=f.items.find(a=>a.kind==='key');
 const all=reachableTiles(f),before=reachableTiles(f,gate||null);
 // In legacy saves, do not require a key if the player already carries one.
 const valid=blocked=>{
  const reach=safeFloorReach(f,blocked);
  if(all.has(cell(f.stairs))&&!reach.has(cell(f.stairs)))return false;
  if(gate&&key&&!f.hero.keys&&before.has(cell(key))){
   const withGate=new Set(blocked);withGate.add(cell(gate));
   if(!safeFloorReach(f,withGate).has(cell(key)))return false;
  }return true;
 };
 const blocked=new Set();
 for(const t of hazards){
  const k=cell(t);blocked.add(k);
  if(!valid(blocked)){blocked.delete(k);t.spent=true}
 }
 // Prefer a non-blocking location for a new wild animal.
 if(f.wildWolf){
  const k=cell(f.wildWolf);blocked.add(k);
  if(!valid(blocked)){
   blocked.delete(k);
   const used=new Set([f.hero,f.stairs,...f.items,...f.enemies,...f.doors,...f.chests,...f.traps,...f.regionTiles,f.merchant,f.lab].filter(Boolean).map(cell));
   const candidates=[...before].filter(n=>!used.has(n)&&n!==k).sort((a,b)=>Math.abs(a%W-f.hero.x)+Math.abs(Math.floor(a/W)-f.hero.y)-Math.abs(b%W-f.hero.x)-Math.abs(Math.floor(b/W)-f.hero.y));
   const p=candidates.find(n=>{const trial=new Set(blocked);trial.add(n);return valid(trial)});
   if(p!==undefined){f.wildWolf.x=p%W;f.wildWolf.y=Math.floor(p/W)}
  }
 }
 f.passageVersion=1;
}
function decorateFloor(f){
 if(f.featureVersion===1)return;
 f.hero.keys=Number.isFinite(f.hero.keys)?Math.max(0,f.hero.keys):0;
 f.doors=[];f.chests=[];f.traps=[];
 const occupied=(x,y)=>[f.hero,f.stairs,...f.items,...f.enemies,...f.doors,...f.chests,...f.traps].some(a=>a.x===x&&a.y===y);
 const free=()=>{const a=[];for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(!f.map[y][x]&&!occupied(x,y)&&dist(f.hero,{x,y})>1)a.push({x,y});return a};
 const all=free(),walk=(x,y)=>inside(x,y)&&!f.map[y][x];
 const corridors=all.filter(a=>dist(a,f.hero)>3&&((walk(a.x-1,a.y)&&walk(a.x+1,a.y)&&!walk(a.x,a.y-1)&&!walk(a.x,a.y+1))||(walk(a.x,a.y-1)&&walk(a.x,a.y+1)&&!walk(a.x-1,a.y)&&!walk(a.x+1,a.y))));
 // Prefer a genuine choke point on the route to the stairs; otherwise a corridor gate.
 const choices=corridors.map(a=>({a,reach:reachableTiles(f,a)})).filter(({a,reach})=>all.some(k=>!(k.x===a.x&&k.y===a.y)&&reach.has(k.y*W+k.x)));
 const choke=choices.filter(q=>!q.reach.has(f.stairs.y*W+f.stairs.x)),pool=choke.length?choke:choices;
 if(pool.length){
   const {a,reach}=pool[rand(pool.length)];
   const keys=all.filter(k=>!(k.x===a.x&&k.y===a.y)&&reach.has(k.y*W+k.x));
   f.doors.push({...a,open:false});f.items.push({...keys[rand(keys.length)],kind:'key'});
 }
 let cells=free();if(cells.length)f.chests.push({...cells.splice(rand(cells.length),1)[0],open:false});
 cells=free().filter(a=>dist(a,f.hero)>3);
 for(let i=0;i<Math.min(2+Math.floor(f.depth/3),5)&&cells.length;i++)f.traps.push({...cells.splice(rand(cells.length),1)[0],kind:i%2?'fire':'spikes',spent:false});
 f.featureVersion=1;
}
function doorAt(x,y){return s.doors.find(d=>d.x===x&&d.y===y&&!d.open)}
function opaque(x,y){return !!s.map[y][x]||!!doorAt(x,y)}
function activeTrap(x,y){return s.traps.find(t=>t.x===x&&t.y===y&&!t.spent)}
function magicTypes(){return ['might','antidote','sunScroll','wardScroll','venom']}
function magicSpec(id){return {might:{icon:'🔶',color:'#f7a83b'},antidote:{icon:'🧪',color:'#65cbed'},sunScroll:{icon:'📜',color:'#ffdc70'},wardScroll:{icon:'📜',color:'#87a8ff'},venom:{icon:'🧪',color:'#78df78'}}[id]}
function normalizeMagic(h){
 if(!h.magic||typeof h.magic!=='object')h.magic={might:1,antidote:1};
 if(!h.effects||typeof h.effects!=='object')h.effects={};
 for(const k of magicTypes())h.magic[k]=Math.max(0,Math.floor(Number(h.magic[k])||0));
 for(const k of ['might','ward','poison'])h.effects[k]=Math.max(0,Math.floor(Number(h.effects[k])||0));
}
function decorateMagic(f){
 normalizeMagic(f.hero);if(f.magicVersion===1)return;
 const occupied=new Set([f.hero,f.stairs,...f.items,...f.enemies,...f.doors,...f.chests,...f.traps].map(a=>a.y*W+a.x));
 const cells=[];for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(!f.map[y][x]&&!occupied.has(y*W+x)&&dist(f.hero,{x,y})>1)cells.push({x,y});
 // Guarantee a supply of antidote where possible, plus three other items.
 const types=['antidote','might','sunScroll',f.depth%2?'venom':'wardScroll'];
 for(const kind of types)if(cells.length)f.items.push({...cells.splice(rand(cells.length),1)[0],kind});
 f.magicVersion=1;
}
function weaponIds(){return ['sword','axe','spear','mace','staff','bow','dagger']}
function gearIds(){return [...weaponIds(),'leather','chain','plate']}
function armorIds(){return ['leather','chain','plate']}
function armorSpec(id){return {leather:{icon:'🟤',def:1,color:'#ad7650'},chain:{icon:'🦺',def:2,color:'#a9c5d1'},plate:{icon:'🛡️',def:3,color:'#e5c57d'}}[id]}
function gearPrice(id){return {sword:12,axe:22,spear:18,mace:26,staff:25,bow:24,dagger:15,leather:10,chain:28,plate:48}[id]}
function owns(h,id){return Object.prototype.hasOwnProperty.call(h.gear,id)}
function normalizeGear(h){
 if(!h.gear||typeof h.gear!=='object')h.gear={leather:100,[h.weapon||'sword']:100};
 for(const k of Object.keys(h.gear)){if(!gearIds().includes(k))delete h.gear[k];else h.gear[k]=Math.max(0,Math.min(100,Math.floor(Number(h.gear[k])||0)))}
 if(!owns(h,'leather'))h.gear.leather=100;
 if(!weaponIds().includes(h.weapon)||!owns(h,h.weapon)){h.weapon='sword';h.gear.sword=100}
 if(!armorIds().includes(h.armor)||!owns(h,h.armor))h.armor='leather';
}
function decorateGear(f){
 normalizeGear(f.hero);normalizeRarity(f.hero);if(f.gearVersion===1)return;
 const used=new Set([f.hero,f.stairs,...f.items,...f.enemies,...f.doors,...f.chests,...f.traps].map(a=>a.y*W+a.x));
 let cells=[];for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(!f.map[y][x]&&!used.has(y*W+x)&&dist(f.hero,{x,y})>1)cells.push({x,y});
 const reach=reachableTiles(f,f.doors.find(d=>!d.open)||null);
 const shops=cells.filter(a=>reach.has(a.y*W+a.x)).sort((a,b)=>dist(a,f.hero)-dist(b,f.hero));
 f.merchant=shops.length?{...shops[0],stock:{potion:3,food:3,antidote:2,sunScroll:1,wardScroll:1}}:null;
 if(f.merchant)cells=cells.filter(a=>a.x!==f.merchant.x||a.y!==f.merchant.y);
 const missing=gearIds().filter(k=>!owns(f.hero,k)),drops=missing.length?missing:['axe','chain','mace','plate'];
 for(let i=0;i<2&&cells.length;i++)f.items.push({...cells.splice(rand(cells.length),1)[0],kind:'gear',gearId:drops.splice(rand(drops.length),1)[0]||'sword',rarity:rollRarity(f.depth)});
 f.gearVersion=1;
}
function raritySpec(n){return [{id:'common',color:'#aab8c3'},{id:'rare',color:'#76baff'},{id:'epic',color:'#bd91ff'},{id:'legendary',color:'#ffad54'},{id:'solar',color:'#ffe578'}][Math.max(0,Math.min(4,Math.floor(Number(n)||0)))]}
function normalizeRarity(h){
 if(!h.rarities||typeof h.rarities!=='object')h.rarities={};
 for(const id of gearIds())if(owns(h,id))h.rarities[id]=Math.min(4,Math.max(0,Math.floor(Number(h.rarities[id])||0)));
 else delete h.rarities[id];
 h.artifacts=Array.isArray(h.artifacts)?[...new Set(h.artifacts.filter(id=>artifactIds().includes(id)))]:[];
 if(!h.artifacts.includes(h.artifact))h.artifact=null;
}
function artifactIds(){return ['artifactBlade','artifactShield','artifactLife']}
function artifactIcon(id){return {artifactBlade:'☀️',artifactShield:'🛡️',artifactLife:'💎'}[id]}
function rollRarity(depth){
 const n=rand(100);
 if(depth>=16&&n<2)return 4;
 if(depth>=8&&n<8)return 3;
 if(depth>=4&&n<23)return 2;
 if(n<45)return 1;return 0;
}
function gearRank(id){return s.hero.rarities[id]||0}
function rarityWeapon(id=s.hero.weapon){return gearRank(id)+(s.hero.artifact==='artifactBlade'?2:0)}
function rarityArmor(id=s.hero.armor){return Math.ceil(gearRank(id)/2)}
function artifactDefense(){return s.hero.artifact==='artifactShield'?1:0}
function artifactHeal(){return s.hero.artifact==='artifactLife'?4:0}
function receiveGear(id,rank){
 const h=s.hero;if(!gearIds().includes(id))return;
 rank=Math.max(0,Math.min(4,Math.floor(Number(rank)||0)));
 if(!owns(h,id)){h.gear[id]=100;h.rarities[id]=rank;notice='gearFound'}
 else if(rank>gearRank(id)){h.rarities[id]=rank;h.gear[id]=100;notice='rarityFound';magicBurst(h.x,h.y,raritySpec(rank).color)}
 else{awardGold(5);notice='gearDuplicate'}
}
function equipArtifact(id){
 const h=s.hero;if(h.hp<=0||attackBusy()||id!==null&&!h.artifacts.includes(id))return;
 stopWalking();h.artifact=id;finish();
}
function bossArtifact(){
 const h=s.hero,idx=s.depth/5-1,id=artifactIds()[idx];
 if(id&&!h.artifacts.includes(id)){h.artifacts.push(id);if(!h.artifact)h.artifact=id;magicBurst(h.x,h.y,'#ffe578')}
 // Bosses award increasingly rare versions of equipped gear.
 const gear=s.depth%10===0?h.armor:h.weapon,rank=Math.min(4,1+Math.floor(s.depth/5));
 if(rank>gearRank(gear)){h.rarities[gear]=rank;h.gear[gear]=100}
}
function weaponPenalty(){return s.hero.gear[s.hero.weapon]===0?2:0}
function armorDefense(){const h=s.hero;return (h.gear[h.armor]>0?armorSpec(h.armor).def+rarityArmor():0)+talentRank('talentArmor')+artifactDefense()}
function wear(id,n){const h=s.hero;h.gear[id]=Math.max(0,h.gear[id]-n)}
function nearMerchant(){return withinReach(s.hero,s.merchant)}
function repairCost(){const h=s.hero;return Math.ceil((200-h.gear[h.weapon]-h.gear[h.armor])/10)}
function monsterName(e){return e.boss?['bossStone','bossFire','bossShadow'][e.variant%3]:['slime','bat','skeleton','mage','golem'][e.kind]||'slime'}
function decorateMonsters(f){
 f.hero.bosses=Math.max(0,Number(f.hero.bosses)||0);
 if(f.monsterVersion===1)return;
 for(let i=0;i<f.enemies.length;i++){
   const e=f.enemies[i],types=f.depth<2?[0,1]:f.depth<4?[0,1,2]:[0,1,2,3,4];
   // Preserve current HP on migrated floors, while adding richer enemies to fresh floors.
   if(f.turn===0)e.kind=types[i%types.length];
   e.maxHp=Math.max(e.hp,Math.min(2+f.depth,8))+(f.turn===0&&e.kind===4?3:0);
   if(f.turn===0)e.hp=e.maxHp;
 }
 if(f.depth%5===0){
   const occupied=new Set([f.hero,f.stairs,...f.items,...f.enemies,...f.doors,...f.chests,...f.traps,...(f.merchant?[f.merchant]:[])].map(a=>a.y*W+a.x));
   const cells=[];for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(!f.map[y][x]&&!occupied.has(y*W+x)&&dist(f.hero,{x,y})>3)cells.push({x,y});
   cells.sort((a,b)=>dist(a,f.stairs)-dist(b,f.stairs));
   let pos=cells[0];if(!pos&&f.enemies.length){const e=f.enemies.pop();pos={x:e.x,y:e.y}}
   if(pos){const hp=24+Math.floor(f.depth/5)*6;f.enemies.push({...pos,kind:5,boss:true,variant:(Math.floor(f.depth/5)-1)%3,hp,maxHp:hp,charge:null,cooldown:2})}
 }
 f.monsterVersion=1;
}
function bossAlive(){return s.enemies.find(e=>e.boss&&e.hp>0)}
function livingWolf(f=s){return f.hero.wolf&&f.hero.wolf.hp>0?f.hero.wolf:null}
function decorateWolf(f){
 if(f.wolfVersion===1)return;
 const h=f.hero;
 if(!h.wolf||typeof h.wolf!=='object')h.wolf=null;
 const used=new Set([h,f.stairs,...f.items,...f.enemies,...f.doors,...f.chests,...f.traps,...(f.merchant?[f.merchant]:[])].map(a=>a.y*W+a.x));
 const reach=reachableTiles(f,f.doors.find(d=>!d.open)||null);
 const cells=[];for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(!f.map[y][x]&&!used.has(y*W+x)&&reach.has(y*W+x))cells.push({x,y});
 cells.sort((a,b)=>dist(a,h)-dist(b,h));
 f.wildWolf=null;
 const w=livingWolf(f);
 if(w){const pos=cells[0]||{x:h.x,y:h.y};w.x=pos.x;w.y=pos.y}
 else{const pos=cells.find(a=>dist(a,h)>=2)||cells[0];if(pos)f.wildWolf={...pos,species:f.depth%2===0?'leopard':'wolf'}}
 f.wolfVersion=1;
}
function companionName(w){return tr(w?.species==='leopard'?'leopard':'wolf')}
function companionIcon(w){return w?.species==='leopard'?'🐆':'🐺'}
function wolfAt(x,y){const w=livingWolf();return !!w&&w.x===x&&w.y===y}
function wildAt(x,y){return !!s.wildWolf&&s.wildWolf.x===x&&s.wildWolf.y===y}
function materialIds(){return ['herb','crystal','essence','ore']}
function materialIcon(id){return {herb:'🌿',crystal:'💎',essence:'✨',ore:'🪨'}[id]}
function normalizeAlchemy(h){
 if(!h.materials||typeof h.materials!=='object')h.materials={};
 if(!h.upgrades||typeof h.upgrades!=='object')h.upgrades={};
 for(const id of materialIds())h.materials[id]=Math.max(0,Math.floor(Number(h.materials[id])||0));
 for(const id of weaponIds())h.upgrades[id]=Math.min(3,Math.max(0,Math.floor(Number(h.upgrades[id])||0)));
}
function decorateAlchemy(f){
 normalizeAlchemy(f.hero);if(f.alchemyVersion===1)return;
 const w=livingWolf(f),used=new Set([f.hero,f.stairs,...f.items,...f.enemies,...f.doors,...f.chests,...f.traps,...(f.merchant?[f.merchant]:[]),...(f.wildWolf?[f.wildWolf]:[]),...(w?[w]:[])].map(a=>a.y*W+a.x));
 const reach=reachableTiles(f,f.doors.find(d=>!d.open)||null);
 let cells=[];for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(!f.map[y][x]&&!used.has(y*W+x))cells.push({x,y});
 const labCells=cells.filter(a=>reach.has(a.y*W+a.x)).sort((a,b)=>dist(a,f.hero)-dist(b,f.hero));
 f.lab=labCells[0]||null;
 if(f.lab)cells=cells.filter(a=>a.x!==f.lab.x||a.y!==f.lab.y);
 for(const id of ['herb','herb','crystal','essence','ore','ore','crystal','essence']){
   if(!cells.length)break;
   const accessible=cells.filter(a=>reach.has(a.y*W+a.x));
   const pool=accessible.length?accessible:cells,pos=pool[rand(pool.length)];
   cells=cells.filter(a=>a!==pos);f.items.push({...pos,kind:'material',materialId:id});
 }
 f.alchemyVersion=1;
}
function nearLab(){return withinReach(s.hero,s.lab)}
function weaponUpgrade(id=s.hero.weapon){return s.hero.upgrades[id]||0}
function recipes(){return {
 potion:{herb:2},might:{herb:1,essence:1},antidote:{herb:1,crystal:1},
 sunScroll:{crystal:1,essence:2},wardScroll:{crystal:2,essence:1},venom:{herb:1,essence:1}
}}
function canPayMaterials(cost){return Object.entries(cost).every(([id,n])=>s.hero.materials[id]>=n)}
function payMaterials(cost){for(const [id,n] of Object.entries(cost))s.hero.materials[id]-=n}
function craftItem(id){
 const h=s.hero,all=recipes();if(h.hp<=0||attackBusy()||!Object.prototype.hasOwnProperty.call(all,id))return;
 const cost=all[id];if(!nearLab()){notice='labNear';render();return}
 if(!canPayMaterials(cost)){notice='needResources';render();return}
 stopWalking();payMaterials(cost);countRun('craftedCount');if(id==='potion')h.pot++;else h.magic[id]++;
 notice='crafted';sound('magic');magicBurst(h.x,h.y,'#89e5bb');finish();
}
function upgradePrice(){const n=weaponUpgrade();return {ore:n+2,crystal:1}}
function upgradeWeapon(){
 const h=s.hero,n=weaponUpgrade(),cost=upgradePrice();if(h.hp<=0||attackBusy()||n>=3)return;
 if(!nearLab()){notice='labNear';render();return}
 if(!canPayMaterials(cost)||h.gold<10*(n+1)){notice='needResources';render();return}
 stopWalking();payMaterials(cost);h.gold-=10*(n+1);h.upgrades[h.weapon]=n+1;
 notice='upgraded';sound('level');magicBurst(h.x,h.y,'#ffe18b');finish();
}
function classIds(){return ['knight','wizard','archer','assassin','queen']}
function classSpec(id){return ({
 knight:{hp:24,str:2,weapon:'sword',icon:'🛡️',color:'#d2a44e',cd:9},
 wizard:{hp:16,str:1,weapon:'staff',icon:'🔮',color:'#b28aeb',cd:10},
 archer:{hp:19,str:1,weapon:'bow',icon:'🏹',color:'#78c994',cd:7},
 assassin:{hp:18,str:2,weapon:'dagger',icon:'🗡️',color:'#6eb7df',cd:6},queen:{hp:18,str:1,weapon:'staff',icon:'❄️',color:'#a7e8ff',cd:11}
 })[id]||{hp:24,str:2,weapon:'sword',icon:'🛡️',color:'#d2a44e',cd:9}}
function normalizeClass(h){
 if(!classIds().includes(h.classId))h.classId='knight';
 h.cooldown=Math.max(0,Math.floor(Number(h.cooldown)||0));h.guard=Math.max(0,Math.floor(Number(h.guard)||0));
}
function talentTree(id){
 return ({
 knight:[['talentVital','♥'],['talentArmor','🛡️'],['talentGuard','☀️']],
 wizard:[['talentStaff','🪄'],['talentFlame','🔥'],['talentFocus','⌛']],
 archer:[['talentBow','🏹'],['talentRange','🎯'],['talentVolley','⚡']],
 assassin:[['talentDagger','🗡️'],['talentShadow','🌘'],['talentStrike','💥']],queen:[['talentIce','💎'],['talentFrost','❄️'],['talentCrown','👑']]
 })[id]||[]
}
function normalizeTalents(h){
 const old=h.talents||{},out={};let remaining=Math.max(0,h.level-1);
 for(const [i,[id]] of talentTree(h.classId).entries()){
   const rank=h.level>=2+i*2&&(i===0||out[talentTree(h.classId)[i-1][0]]>0)?Math.min(3,remaining,Math.max(0,Math.floor(Number(old[id])||0))):0;
   out[id]=rank;remaining-=rank;
 }
 h.talents=out;
}
function talentRank(id){return s.hero.talents?.[id]||0}
function talentPoints(){return Math.max(0,s.hero.level-1-Object.values(s.hero.talents).reduce((a,b)=>a+b,0))}
function canLearnTalent(id){
 const h=s.hero,tree=talentTree(h.classId),i=tree.findIndex(([k])=>k===id);
 return h.hp>0&&i>=0&&h.level>=2+i*2&&talentPoints()>0&&talentRank(id)<3&&(i===0||talentRank(tree[i-1][0])>0);
}
function learnTalent(id){
 if(attackBusy()||!canLearnTalent(id))return;
 stopWalking();const h=s.hero;h.talents[id]++;
 if(id==='talentVital'){h.max+=2;h.hp=Math.min(h.max,h.hp+2)}
 sound('level');notice='talentLearned';magicBurst(h.x,h.y,classSpec(h.classId).color);finish();
}
function talentWeapon(id){return id==='staff'?talentRank('talentStaff'):id==='bow'?talentRank('talentBow'):id==='dagger'?talentRank('talentDagger'):0}
function talentRange(id){return id==='bow'?talentRank('talentRange'):0}
function talentSkillDamage(){const id=s.hero.classId;return id==='queen'?6+talentRank('talentIce'):id==='wizard'?8+2*talentRank('talentFlame'):id==='archer'?6+2*talentRank('talentVolley'):7+2*talentRank('talentStrike')}
function talentCooldown(){return Math.max(1,classSpec(s.hero.classId).cd-talentRank('talentFocus')-talentRank('talentCrown'))}
function regionId(depth){return ['ruins','ice','fire','forest','shadowRealm'][Math.min(4,Math.max(0,Math.floor((depth-1)/5)))]}
function regionSpec(depth){
 const id=regionId(depth);
 return {
 ruins:{id:'ruins',icon:'🏛️',accent:'#e9c488',glow:'255,190,104',floor:['#827c70','#8e887c','#898173','#938b7d','#7f796f'],wall:['#434c52','#4b5358','#50595e','#3e484f'],base:'#68665f',edge:'#a59b86',light:'#b9b0a0',dark:'#69645d',mortar:'#303a42',hazard:null},
 ice:{id:'ice',icon:'❄️',accent:'#b7e8f4',glow:'122,205,242',floor:['#7594a4','#839eac','#718d9c','#8ba6b2','#7b98a7'],wall:['#405967','#486574','#526d7c','#394f5e'],base:'#587584',edge:'#9bbbc8',light:'#d2e3e7',dark:'#607c8a',mortar:'#2e4655',hazard:'frost'},
 fire:{id:'fire',icon:'🔥',accent:'#ffc18b',glow:'255,142,84',floor:['#8d7063','#97796a','#886b62','#a0806e','#907467'],wall:['#59494a','#655050','#6e5751','#504346'],base:'#70564d',edge:'#b28b73',light:'#c9a991',dark:'#705951',mortar:'#3e3439',hazard:'lava'},
 forest:{id:'forest',icon:'🌿',accent:'#b5e3a0',glow:'152,209,129',floor:['#78836c','#848e74','#748169','#8b947b','#727e6a'],wall:['#43534a','#4a5b4e','#536352','#3d4e45'],base:'#5e6b59',edge:'#a7b29a',light:'#c2c9a9',dark:'#5c6956',mortar:'#303d37',hazard:'spring'},
 shadowRealm:{id:'shadowRealm',icon:'🌘',accent:'#d5b9fc',glow:'180,133,245',floor:['#797386','#857d92','#716c80','#8d839b','#7e768a'],wall:['#464256','#50495f','#5a5268','#403d50'],base:'#60586c',edge:'#a79bb8',light:'#bfb4ca',dark:'#5f596f',mortar:'#302d40',hazard:'shadow'}
 }[id]
}

function decorateRegion(f){
 if(f.regionVersion===1&&Array.isArray(f.regionTiles))return;
 f.region=regionId(f.depth);f.regionTiles=[];
 const spec=regionSpec(f.depth);if(spec.hazard){
   const w=livingWolf(f),used=new Set([f.hero,f.stairs,...f.items,...f.enemies,...f.doors,...f.chests,...f.traps,...(f.merchant?[f.merchant]:[]),...(f.lab?[f.lab]:[]),...(f.wildWolf?[f.wildWolf]:[]),...(w?[w]:[])].map(a=>a.y*W+a.x));
   const cells=[];for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(!f.map[y][x]&&!used.has(y*W+x)&&dist(f.hero,{x,y})>2)cells.push({x,y});
   // Keep hazardous cells off one-tile bottlenecks to avoid forcing damage.
   const roomCells=cells.filter(a=>[[1,0],[-1,0],[0,1],[0,-1]].filter(([dx,dy])=>!f.map[a.y+dy][a.x+dx]).length>=3);
   for(let i=0;i<3&&roomCells.length;i++)f.regionTiles.push({...roomCells.splice(rand(roomCells.length),1)[0],kind:spec.hazard,spent:false});
 }
 f.regionVersion=1;
}
function terrainAt(x,y){return s.regionTiles.find(t=>t.x===x&&t.y===y&&!t.spent)}
function stepRegion(x,y){
 const t=terrainAt(x,y),h=s.hero;if(!t)return;
 t.spent=true;
 if(t.kind==='spring'){h.hp=Math.min(h.max,h.hp+3);notice='springHeal';magicBurst(x,y,'#a1ed90');return}
 if(t.kind==='shadow'){h.effects.poison=Math.max(h.effects.poison,2);notice='shadowHit';magicBurst(x,y,'#b98bfc')}
 else{heroDamage(t.kind==='lava'?2:1,t.kind==='lava'?'deathLava':'deathFrost');notice=t.kind==='lava'?'lavaHit':'frostHit';heroHit=Date.now();magicBurst(x,y,t.kind==='lava'?'#ff8446':'#a8eaff')}
 stopWalking();
}
function runFields(){return ['kills','turnCount','earnedGold','chestsOpened','craftedCount','potionsUsed']}
function normalizeRun(h){
 if(!h.run||typeof h.run!=='object')h.run={id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12)};
 if(typeof h.run.id!=='string')h.run.id=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);
 for(const k of runFields())h.run[k]=Math.max(0,Math.floor(Number(h.run[k])||0));
}
function countRun(k,n=1){s.hero.run[k]+=n}
function awardGold(n){s.hero.gold+=n;countRun('earnedGold',n)}
function medalSpecs(){
 const h=s.hero,r=h.run;
 return [
 ['medalFirst','⚔️',r.kills,1],['medalHunter','🏹',r.kills,25],
 ['medalBoss','👑',h.bosses,1],['medalDepth','🧭',s.depth,10],
 ['medalGold','🪙',r.earnedGold,100],['medalWolf','🐺',h.wolf?1:0,1],
 ['medalCraft','⚗️',r.craftedCount,5],['medalUpgrade','🔨',Math.max(0,...Object.values(h.upgrades)),3],
 ['medalTalent','🌟',Object.values(h.talents).reduce((a,b)=>a+b,0),3],['medalShadow','🌘',s.depth,25],['victoryMedal','☀',h.story.shards.length,5]
 ]
}
let glory={medals:{},records:[],bestDepth:0,bestLevel:0,completed:0,archivedId:''};
try{
 const g=JSON.parse(localStorage.getItem('sun-pixel-glory-v1'));
 if(g&&typeof g==='object'){glory.medals=g.medals&&typeof g.medals==='object'?g.medals:{};glory.records=Array.isArray(g.records)?g.records.filter(a=>a&&typeof a.id==='string'&&classIds().includes(a.classId)).slice(0,20):[];glory.bestDepth=Math.max(0,Number(g.bestDepth)||0);glory.bestLevel=Math.max(0,Number(g.bestLevel)||0);glory.completed=Math.max(0,Number(g.completed)||0);glory.archivedId=typeof g.archivedId==='string'?g.archivedId:''}
}catch(e){}
let medalToast=[];
function saveGlory(){try{localStorage.setItem('sun-pixel-glory-v1',JSON.stringify(glory))}catch(e){}}
function archiveRun(reason){
 const h=s.hero,id=h.run.id;if(glory.archivedId===id||glory.records.some(a=>a.id===id))return;
 glory.archivedId=id;glory.completed++;
 glory.records.push({id,classId:h.classId,depth:s.depth,level:h.level,kills:h.run.kills,gold:h.run.earnedGold,bosses:h.bosses,reason,deathCause:reason==='fallen'?h.deathCause:null});
 glory.records.sort((a,b)=>b.depth-a.depth||b.bosses-a.bosses||b.level-a.level||b.kills-a.kills||b.gold-a.gold);
 glory.records=glory.records.slice(0,20);
 saveGlory();
}
function updateGlory(){
 const h=s.hero;glory.bestDepth=Math.max(glory.bestDepth,s.depth);glory.bestLevel=Math.max(glory.bestLevel,h.level);
 for(const [id,icon,value,target] of medalSpecs())if(value>=target&&!glory.medals[id]){glory.medals[id]=true;medalToast.push(id);sound('level')}
 if(h.story.completed)archiveRun('victory');else if(h.hp<=0)archiveRun('fallen');saveGlory();
}
function normalizeStory(h){
 if(!h.story||typeof h.story!=='object')h.story={};
 const a=h.story;
 a.shards=Array.isArray(a.shards)?[...new Set(a.shards.filter(n=>Number.isInteger(n)&&n>=1&&n<=5))]:Array.from({length:Math.min(5,Math.max(0,Math.floor(h.bosses||0)))},(_,i)=>i+1);
 a.completed=a.shards.length===5;a.victorySeen=a.completed&&a.victorySeen===true;
 a.secrets=Math.max(0,Math.floor(Number(a.secrets)||0));a.claimed=Array.isArray(a.claimed)?[...new Set(a.claimed.filter(k=>['questFirst','questSecret','questWolf','questBoss','questDeep'].includes(k)))]:[];
}
function decorateSecret(f){
 if(f.secretVersion===1)return;f.secretVersion=1;f.secret=null;
 const reach=reachableTiles(f,f.doors.find(d=>!d.open)||null);
 const used=new Set([f.hero,f.stairs,...f.items,...f.enemies,...f.doors,...f.chests,...f.traps,...f.regionTiles,...(f.merchant?[f.merchant]:[]),...(f.lab?[f.lab]:[]),...(f.wildWolf?[f.wildWolf]:[]),...(livingWolf(f)?[livingWolf(f)]:[])].map(a=>a.y*W+a.x));
 const dirs=[[1,0],[-1,0],[0,1],[0,-1]],candidates=[];
 const interior=(x,y)=>x>=1&&x<W-1&&y>=1&&y<H-1;
 for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
   if(f.map[y][x]||!reach.has(y*W+x)||used.has(y*W+x))continue;
   for(const [dx,dy] of dirs)for(const sign of [-1,1]){
     const door={x:x+dx,y:y+dy},cells=[{x:x+2*dx,y:y+2*dy},{x:x+3*dx,y:y+3*dy},{x:x+2*dx-dy*sign,y:y+2*dy+dx*sign},{x:x+3*dx-dy*sign,y:y+3*dy+dx*sign}];
     if(![door,...cells].every(q=>interior(q.x,q.y)&&f.map[q.y][q.x]===1))continue;
     // All chamber tiles initially solid; no connection to existing corridors.
     if(cells.some(q=>dirs.some(([i,j])=>f.map[q.y+j]?.[q.x+i]===0)))continue;
     if(dirs.filter(([i,j])=>f.map[door.y+j]?.[door.x+i]===0).length!==1)continue;
     candidates.push({door,cells,approach:{x,y},treasure:cells[3],open:false,looted:false});
   }
 }
 // Small two-cell vault fallback for cramped floors.
 if(!candidates.length)for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
   if(f.map[y][x]||!reach.has(y*W+x)||used.has(y*W+x))continue;
   for(const [dx,dy] of dirs){
     const door={x:x+dx,y:y+dy},cells=[{x:x+2*dx,y:y+2*dy},{x:x+3*dx,y:y+3*dy}];
     if(![door,...cells].every(q=>interior(q.x,q.y)&&f.map[q.y][q.x]===1))continue;
     if(cells.some(q=>dirs.some(([i,j])=>f.map[q.y+j]?.[q.x+i]===0)))continue;
     if(dirs.filter(([i,j])=>f.map[door.y+j]?.[door.x+i]===0).length!==1)continue;
     candidates.push({door,cells,approach:{x,y},treasure:cells[1],open:false,looted:false});
   }
 }
 if(candidates.length)f.secret=candidates[rand(candidates.length)];
}
function revealSecret(){
 const q=s.secret,h=s.hero;
 if(!q||q.open||h.hp<=0||!isSeen(q.door.x,q.door.y)||!withinReach(h,q.door))return false;
 stopWalking();q.open=true;s.map=s.map.map(row=>row.slice());
 for(const p of [q.door,...q.cells])s.map[p.y][p.x]=0;
 sound('door');notice='secretFound';magicBurst(q.door.x,q.door.y,'#ffd576');finish();return true;
}
function lootSecret(x,y){
 const q=s.secret,h=s.hero;if(!q||!q.open||q.looted||q.treasure.x!==x||q.treasure.y!==y)return;
 q.looted=true;h.story.secrets++;countRun('chestsOpened');awardGold(30);h.pot+=2;h.materials.ore++;sound('chest');notice='secretTreasure';magicBurst(x,y,'#ffe59b');
}
function questSpecs(){
 const h=s.hero,a=h.story;
 return [['questFirst','⚔️',h.run.kills,5,15,1],['questSecret','🗝️',a.secrets,1,20,1],['questWolf','🐺',h.wolf?1:0,1,10,1],['questBoss','☀️',a.shards.length,1,25,2],['questDeep','👑',a.shards.length,5,100,5]];
}
function claimQuest(id){
 const h=s.hero,q=questSpecs().find(a=>a[0]===id);
 if(!q||h.hp<=0||attackBusy()||h.story.claimed.includes(id)||q[2]<q[3])return;
 stopWalking();h.story.claimed.push(id);awardGold(q[4]);h.pot+=q[5];notice='questReward';sound('level');magicBurst(h.x,h.y,'#ffe69e');finish();
}
function save(){if(newPlayer)return;try{localStorage.setItem(key,JSON.stringify(s))}catch(e){}}
try{let a=JSON.parse(localStorage.getItem(key));if(a&&a.map?.length===H&&a.map.every(r=>r.length===W)&&a.hero&&a.enemies&&a.items&&a.stairs){s=a;notice='saved'}}catch(e){}let newPlayer=!s;if(!s)s=build();
const WEAPONS={
 sword:{icon:'🗡️',min:2,max:4,ms:270,color:'#ffe4a0'},
 axe:{icon:'🪓',min:3,max:5,ms:410,color:'#ffc47b'},
 spear:{icon:'🔱',min:2,max:3,ms:210,color:'#a6f3ff'},
 mace:{icon:'🔨',min:3,max:6,ms:460,color:'#ffde85'},staff:{icon:'🪄',min:2,max:4,ms:300,color:'#b39aff',range:4},bow:{icon:'🏹',min:2,max:3,ms:250,color:'#d9e89c',range:4},dagger:{icon:'🗡️',min:2,max:3,ms:180,color:'#a9d9ff'}
};
function normalizeHero(h){
 normalizePet(h.wolf);
 if(!Object.prototype.hasOwnProperty.call(WEAPONS,h.weapon))h.weapon='sword';
 h.level=Math.max(1,Number(h.level)||1);h.xp=Math.max(0,Number(h.xp)||0);h.str=Math.max(1,Number(h.str)||1);
}
normalizeHero(s.hero);normalizeClass(s.hero);normalizeTalents(s.hero);normalizeRun(s.hero);normalizeStory(s.hero);
function normalizeExploration(){
 const h=s.hero;
 h.sat=Number.isFinite(h.sat)?Math.min(100,Math.max(0,h.sat)):100;
 h.food=Number.isFinite(h.food)?Math.max(0,h.food):2;
 if(!Array.isArray(s.seen)||s.seen.length!==W*H)s.seen=Array(W*H).fill(false);
 if(!s.foodVersion){
   const candidates=[];
   for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(!s.map[y][x]&&dist(h,{x,y})>1&&!(s.stairs.x===x&&s.stairs.y===y)&&!s.items.some(a=>a.x===x&&a.y===y)&&!s.enemies.some(a=>a.x===x&&a.y===y))candidates.push({x,y});
   for(let i=0;i<3&&candidates.length;i++)s.items.push({...candidates.splice(rand(candidates.length),1)[0],kind:'food'});
   s.foodVersion=1;
 }
}
normalizeExploration();decorateFloor(s);decorateMagic(s);decorateGear(s);decorateMonsters(s);decorateWolf(s);decorateAlchemy(s);decorateRegion(s);decorateSecret(s);ensureSafePassages(s);
let visible=new Uint8Array(W*H);
function lineVisible(x0,y0,x1,y1){
 let x=x0,y=y0,dx=Math.abs(x1-x0),dy=Math.abs(y1-y0),sx=Math.sign(x1-x0),sy=Math.sign(y1-y0),err=dx-dy;
 while(x!==x1||y!==y1){
   const twice=2*err;let nx=x,ny=y;
   if(twice>-dy){err-=dy;nx+=sx}
   if(twice<dx){err+=dx;ny+=sy}
   if(nx!==x&&ny!==y&&opaque(nx,y)&&opaque(x,ny))return false;
   x=nx;y=ny;if(x===x1&&y===y1)return true;
   if(opaque(x,y))return false;
 }
 return true;
}
function updateVision(){
 visible.fill(0);const h=s.hero,r=5;
 for(let y=Math.max(0,h.y-r);y<=Math.min(H-1,h.y+r);y++)for(let x=Math.max(0,h.x-r);x<=Math.min(W-1,h.x+r);x++){
   if((x-h.x)**2+(y-h.y)**2<=r*r&&lineVisible(h.x,h.y,x,y)){visible[y*W+x]=1;s.seen[y*W+x]=true}
 }
}
function isVisible(x,y){return inside(x,y)&&visible[y*W+x]===1}
function isSeen(x,y){return inside(x,y)&&!!s.seen[y*W+x]}
function normalizePet(w){if(!w||typeof w!=='object')return;w.sat=Number.isFinite(w.sat)?Math.max(0,Math.min(100,Math.floor(w.sat))):100;w.hungerClock=Math.max(0,Math.floor(Number(w.hungerClock)||0))%12;}
function deathText(cause){const allowed=['deathHunger','deathFire','deathSpikes','deathFrost','deathLava','poison','slime','bat','skeleton','mage','golem','bossStone','bossFire','bossShadow','deathUnknown'];return tr(allowed.includes(cause)?cause:'deathUnknown')}
function heroDamage(amount,cause){const h=s.hero;if(h.hp<=0)return 0;const old=h.hp;h.hp=Math.max(0,h.hp-Math.max(0,amount));if(h.hp===0)h.deathCause=cause;return old-h.hp}
function petHungerTurn(){const w=livingWolf();if(!w)return;normalizePet(w);const old=w.sat;w.hungerClock=(w.hungerClock+1)%12;if(w.hungerClock%3===0)w.sat=Math.max(0,w.sat-1);if(old>25&&w.sat<=25){stopWalking();sound('warning');notice='petHungry'}if(w.sat===0&&w.hungerClock%4===0){damageWolf(1,'deathHunger');if(w.hp===0)notice='petStarved'}}
function hungerTurn(){
 const h=s.hero,old=h.sat;
 if(s.turn%2===0)h.sat=Math.max(0,h.sat-1);
 if(h.sat===0&&s.turn%4===0){heroDamage(1,'deathHunger');notice='starving';heroHit=Date.now()}
 else if(old>20&&h.sat<=20)notice='hungry';
}
updateVision();
let attackFx=null,particles=[],enemyHit=null,heroHit=null,magicFx=[],wolfFx=null,shotFx=[],foeFx=[];
function gainXP(n){
 const h=s.hero;h.xp+=n;
 let up=false;
 while(h.xp>=h.level*10){h.xp-=h.level*10;h.level++;h.max+=3;h.hp=Math.min(h.max,h.hp+3);h.str++;up=true}
 return up;
}
function bonusDamage(){return s.hero.effects.might>0?2:0}
function wolfXP(n){
 const w=livingWolf();if(!w)return;
 w.xp+=n;let up=false;while(w.xp>=w.level*8){w.xp-=w.level*8;w.level++;w.max+=2;w.hp=Math.min(w.max,w.hp+2);up=true}
 if(up)magicBurst(w.x,w.y,w.species==='leopard'?'#bcefff':'#ffd97b',w.species==='leopard'?'frost':'spark');
}
function damageWolf(n,cause='combat'){
 const w=livingWolf();if(!w)return;w.hp=Math.max(0,w.hp-n);magicBurst(w.x,w.y,'#ff8b73');
 if(w.hp===0){w.deathCause=cause;notice=cause==='deathHunger'?'petStarved':w.species==='leopard'?'leopardLost':'wolfLost';stopWalking()}
}
function wolfStep(w,goal){
 const h=s.hero,start=w.y*W+w.x,prev=new Int32Array(W*H);prev.fill(-1);prev[start]=start;const q=[start];
 const blocked=new Set(s.enemies.map(e=>e.y*W+e.x));blocked.add(h.y*W+h.x);
 if(s.merchant)blocked.add(s.merchant.y*W+s.merchant.x);
 for(const t of s.traps)if(!t.spent)blocked.add(t.y*W+t.x);
 for(const t of s.regionTiles)if(!t.spent&&t.kind!=='spring')blocked.add(t.y*W+t.x);
 if(s.wildWolf)blocked.add(s.wildWolf.y*W+s.wildWolf.x);
 for(let i=0;i<q.length;i++){
   const id=q[i],x=id%W,y=Math.floor(id/W);
   if(id!==start&&adjacent({x,y},goal)){let k=id;while(prev[k]!==start)k=prev[k];return {x:k%W,y:Math.floor(k/W)}}
   for(const [dx,dy] of directions8()){
    const nx=x+dx,ny=y+dy,k=ny*W+nx;
    if(!stepAllowed(x,y,nx,ny)||opaque(nx,ny)||blocked.has(k)||prev[k]!==-1)continue;
    prev[k]=id;q.push(k);
   }
 }return null;
}
function wolfTurn(){
 const w=livingWolf(),h=s.hero;if(!w||h.hp<=0)return;
 w.skillCd=Math.max(0,(w.skillCd||0)-1);w.comboCd=Math.max(0,(w.comboCd||0)-1);if(w.skipAction){delete w.skipAction;return}
 const enemies=s.enemies.filter(e=>dist(e,h)<=4&&lineVisible(w.x,w.y,e.x,e.y)).sort((a,b)=>dist(w,a)-dist(w,b));
 const e=enemies.find(e=>adjacent(w,e));
 if(e){const damage=1+w.level;wolfFx={from:{x:w.x,y:w.y},to:{x:e.x,y:e.y},start:Date.now()};e.hp-=damage;magicBurst(e.x,e.y,w.species==='leopard'?'#b5efff':'#f9d275',w.species==='leopard'?'frost':'spark');sound('wolf');notice=w.species==='leopard'?'leopardHit':'wolfHit';if(e.hp<=0)rewardKill(e);return}
 const target=dist(w,h)>3?h:(enemies[0]||h);
 if(withinReach(w,target))return;
 const p=wolfStep(w,target);if(p){w.x=p.x;w.y=p.y}
}
function tameWolf(){
 stopWalking();const h=s.hero,w=s.wildWolf;
 if(h.hp<=0||attackBusy()||livingWolf())return;
 if(!withinReach(h,w)){notice='companionNear';render();return}
 if(!h.food){notice='companionNoFood';render();return}
 h.food--;h.wolf={...w,hp:12,max:12,level:1,xp:0,skillCd:0,comboCd:0,sat:100,hungerClock:0};s.wildWolf=null;notice=w.species==='leopard'?'leopardTamed':'tamed';sound('wolf');magicBurst(w.x,w.y,w.species==='leopard'?'#b5efff':'#ffd575');finish();
}
function petTarget(w,combo=false){
 const h=s.hero;
 return s.enemies.filter(e=>isVisible(e.x,e.y)&&lineVisible(w.x,w.y,e.x,e.y)&&(combo?adjacent(w,e)&&adjacent(h,e):dist(w,e)<=3)).sort((a,b)=>dist(w,a)-dist(w,b))[0]||null
}
function petAbility(combo=false){
 const h=s.hero,w=livingWolf();if(!w||h.hp<=0||attackBusy()||(combo?w.comboCd:w.skillCd)>0||dist(h,w)>4)return;
 const leopard=w.species==='leopard',target=combo||leopard?petTarget(w,combo):null;
 if((combo||leopard)&&!target){notice='noTarget';render();return}
 stopWalking();sound('magic');notice='petUsed';
 if(combo){
  w.comboCd=7;target.hp-=Math.max(1,h.str)+2+w.level;
  wolfFx={from:{x:w.x,y:w.y},to:{x:target.x,y:target.y},start:Date.now()};
  magicBurst(target.x,target.y,'#b9efff','frost');magicBurst(h.x,h.y,'#ffe1a0','sun');
 }else if(leopard){
  w.skillCd=9;target.hp-=3+w.level;if(!target.boss)target.frozen=Math.max(target.frozen||0,1);
  magicBurst(w.x,w.y,'#b5efff','frost');magicBurst(target.x,target.y,'#b5efff','frost',150);
 }else{
  w.skillCd=9;h.guard=Math.max(h.guard,2);magicBurst(w.x,w.y,'#ffe0a0','ward');magicBurst(h.x,h.y,'#b8efff','shield')
 }
 if(target&&target.hp<=0)rewardKill(target);
 w.skipAction=true;enemyTurn();finish();
}
function feedWolf(){
 stopWalking();const h=s.hero,w=livingWolf();if(h.hp<=0||attackBusy()||!w)return;
 if(!withinReach(h,w)){notice='companionNear';render();return}
 if(!h.food){notice='companionNoFood';render();return}
 normalizePet(w);if(w.hp>=w.max&&w.sat>=100){notice='companionFull';render();return}
 h.food--;w.hp=Math.min(w.max,w.hp+5);w.sat=Math.min(100,w.sat+45);sound('heal');notice='companionFed';magicBurst(w.x,w.y,'#a1ecaa');enemyTurn();finish();
}
function rewardKill(e){
 const h=s.hero;if(!s.enemies.includes(e))return;s.enemies=s.enemies.filter(a=>a!==e);
 countRun('kills');wolfXP(e.boss?10:2);
 if(e.boss){sound('boss');awardGold(40);h.pot+=2;h.bosses++;if(s.depth%5===0&&s.depth<=25&&!h.story.shards.includes(s.depth/5))h.story.shards.push(s.depth/5);if(h.story.shards.length===5&&!h.story.completed){h.story.completed=true;h.story.victorySeen=false;h.story.victoryPending=true}h.materials.ore+=2;h.materials.essence++;bossArtifact();gainXP(20);notice='bossWin';magicBurst(e.x,e.y,'#ffda65')}
 else{awardGold(3);if(rand(4)===0)h.materials[materialIds()[rand(4)]]++;notice=gainXP(4)?'levelup':'kill';if(notice==='levelup')sound('level')}
}
function magicBurst(x,y,color,kind='spark',delay=0){
 magicFx.push({x:x*T+16,y:y*T+16,color,kind,start:Date.now()+delay});
 if(magicFx.length>100)magicFx.splice(0,magicFx.length-100);
 if(!delay)sparkBurst({to:{x,y},color});
}
function tickEffects(){
 const h=s.hero;
 if(h.effects.poison>0){heroDamage(1,'poison');h.effects.poison--;heroHit=Date.now();notice='poisonTick';}
 for(const k of ['might','ward'])if(h.effects[k]>0)h.effects[k]--;
 for(const e of [...s.enemies])if(e.poison>0){
   e.poison--;e.hp-=2;if(isVisible(e.x,e.y))magicBurst(e.x,e.y,'#82f28a');
   if(e.hp<=0)rewardKill(e);
 }
 if(h.hp<=0)notice='dead';
}
function attackBusy(){return attackFx&&Date.now()-attackFx.start<attackFx.ms}
function beginAttack(h,e,damage){
 const w=WEAPONS[h.weapon],now=Date.now();
 attackFx={start:now,ms:w.ms,weapon:h.weapon,from:{x:h.x,y:h.y},to:{x:e.x,y:e.y},damage,color:'#9ce5ff',frost:true,hit:false};
 enemyHit={enemy:e,start:now+w.ms*.38,until:now+w.ms};
}
function sparkBurst(f){
 const x=f.to.x*T+16,y=f.to.y*T+16;
 for(let i=0;i<19;i++){
  const a=Math.random()*Math.PI*2,v=24+Math.random()*68;
  particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,at:Date.now(),life:260+Math.random()*220,color:f.frost?(i%2?'#e4faff':'#8cdcff'):(i%3===0?'#fff9dd':i%3===1?f.color:'#ff943c'),size:1+i%3});
 }
}
function glowOrb(x,y,r,color,alpha=.7){
 ctx.save();ctx.globalAlpha=alpha;
 const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#fff8dc');g.addColorStop(.22,color);g.addColorStop(1,'#00000000');
 ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();
}
function magicRing(x,y,r,color,width=1.5,alpha=1){
 ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();ctx.restore();
}
function spellArt(f,p,now){
 const x=f.x,y=f.y,k=f.kind,fade=1-p,r=5+25*p;
 ctx.save();ctx.globalAlpha=fade;
 if(k==='frost'){
 glowOrb(x,y,12+12*p,'#9ddfff',fade*.7);magicRing(x,y,r,'#bcefff',1.4,fade);
 for(let i=0;i<6;i++){const a=i*Math.PI/3+p,rr=5+18*p;iceFlake(x+Math.cos(a)*rr,y+Math.sin(a)*rr,2.5+2*fade,a)}
 }else if(k==='sun'||k==='fire'){
  glowOrb(x,y,14+16*p,k==='fire'?'#ff893b':'#ffe3a0',fade*.85);
  magicRing(x,y,r,f.color,2.5,fade);magicRing(x,y,r*.67,'#fff1b8',1,fade);
  for(let i=0;i<12;i++){const a=i*Math.PI/6+p*.8,rr=8+p*25,xx=x+Math.cos(a)*rr,yy=y+Math.sin(a)*rr;
   ctx.strokeStyle=i%2?'#fff2bd':f.color;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(x+Math.cos(a)*(rr+5*fade),y+Math.sin(a)*(rr+5*fade));ctx.stroke();
   if(k==='fire')poly([[xx-2,yy+3],[xx-3,yy-1],[xx,yy-7],[xx+3,yy-1],[xx+2,yy+3]],i%2?'#ffb85e':'#ff713a')
  }
  if(k==='sun'){ctx.save();ctx.globalAlpha=fade*.7;rect(x-1,y-28*fade,2,28*fade,'#fff6c7');ctx.restore();sunEmblem(x,y,8+5*p,'#fff3b5')}
 }else if(k==='shield'||k==='ward'){
  magicRing(x,y,12+9*p,f.color,2,fade);magicRing(x,y,17+11*p,'#fff4c8',.8,fade*.75);
  for(let i=0;i<6;i++){const a=i*Math.PI/3+p*1.2,xx=x+Math.cos(a)*r,yy=y+Math.sin(a)*r;poly([[xx,yy-3],[xx+3,yy],[xx,yy+3],[xx-3,yy]],f.color)}
 }else if(k==='heal'||k==='cleanse'){
  glowOrb(x,y,22,'#8df2a8',fade*.6);
  for(let i=0;i<7;i++){const xx=x+Math.sin(i*2+p*3)*12,yy=y+10-p*32-i%3*5;rect(xx-1,yy-3,2,6,'#e0ffd5');rect(xx-3,yy-1,6,2,'#e0ffd5')}
 }else if(k==='venom'){
  glowOrb(x,y,18+8*p,'#78dd61',fade*.5);
  for(let i=0;i<8;i++){const a=i*Math.PI/4+p*2,rr=4+p*19;magicRing(x+Math.cos(a)*rr,y+Math.sin(a)*rr-p*6,1.5+i%3,'#a4f88b',1,fade)}
 }else if(k==='shadow'){
  for(let i=0;i<3;i++){ctx.strokeStyle=i%2?'#c5acff':'#6bc8fa';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,7+i*5+p*9,p*3+i*1.9,p*3+i*1.9+1.8);ctx.stroke()}
  glowOrb(x,y,16,'#9074d8',fade*.6);
 }else if(k==='lightning'){
  for(let i=0;i<4;i++){const a=i*Math.PI/2+p*.4;ctx.strokeStyle=i%2?'#eefaff':f.color;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x,y);for(let j=1;j<=5;j++){const d=j*r/5,offset=(j%2?1:-1)*3;ctx.lineTo(x+Math.cos(a)*d-Math.sin(a)*offset,y+Math.sin(a)*d+Math.cos(a)*offset)}ctx.stroke()}
  glowOrb(x,y,15,'#b9b6ff',fade*.7);
 }else{
  magicRing(x,y,r,f.color,1.6,fade);for(let i=0;i<8;i++){const a=i*Math.PI/4+p*2;rect(x+Math.cos(a)*r,y+Math.sin(a)*r,2,2,f.color)}
 }
 ctx.restore();
}
function drawMagic(now){
 shotFx=shotFx.filter(f=>now-f.at<340);
 for(const f of shotFx){
  if(now<f.at)continue;
  const p=Math.min(1,(now-f.at)/250),x=f.x+(f.tx-f.x)*p,y=f.y+(f.ty-f.y)*p,a=Math.atan2(f.ty-f.y,f.tx-f.x);
  ctx.save();ctx.translate(x,y);ctx.rotate(a);
  if(f.kind==='arrow'){
   rect(-13,-.7,16,1.4,'#e7cb92');poly([[3,-2.5],[8,0],[3,2.5]],'#f0faff');poly([[-13,-2.5],[-9,0],[-13,2.5],[-11,0]],'#7bcda4');
  }else if(f.kind==='shadow'){
   ctx.globalAlpha=.8;poly([[-15,-3],[7,0],[-15,3],[-6,0]],'#b4a0ff');rect(-3,-1,9,2,'#eefaff');
  }else{
   for(let i=4;i>=1;i--)glowOrb(-i*4,0,4+i*.6,f.color,.5/i);
   glowOrb(0,0,f.kind==='fire'?10:8,f.color,.95);
   if(f.kind==='lightning'){ctx.strokeStyle='#f0f8ff';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(-17,0);ctx.lineTo(-13,-3);ctx.lineTo(-8,3);ctx.lineTo(-3,-2);ctx.lineTo(3,0);ctx.stroke()}
  }ctx.restore();
 }
 magicFx=magicFx.filter(f=>now-f.start<680);
 for(const f of magicFx)if(now>=f.start)spellArt(f,(now-f.start)/680,now);
 const h=s.hero,pos=actorPosition(h,now),x=pos.x*T+16,y=pos.y*T+16;
 if(h.guard>0||h.effects.ward>0){
  const co=h.guard>0?'#b4eaff':'#7bafff';magicRing(x,y,20,co,1.6,.75);magicRing(x,y,23,co,.7,.35);
  ctx.save();ctx.strokeStyle=co;ctx.globalAlpha=.65;ctx.lineWidth=1;ctx.beginPath();
  for(let i=0;i<=6;i++){const a=i*Math.PI/3+now/1800;const xx=x+Math.cos(a)*21,yy=y+Math.sin(a)*21;i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy)}ctx.stroke();ctx.restore();
 }
 for(const [k,color,r] of [['might','#ffbd56',17],['poison','#7dde79',14]])if(h.effects[k]>0){
  for(let i=0;i<4;i++){const a=now/450+i*Math.PI/2;glowOrb(x+Math.cos(a)*r,y+Math.sin(a)*r*.6,3,color,.7)}
 }
}
function drawWeapon(kind){
 if(kind==='staff'){rect(-6,-1.5,25,3,'#694b42');rect(-5,-1,23,1,'#d3b07d');rect(12,-2,3,4,'#e0bd6a');poly([[15,-4],[19,-7],[24,0],[19,7],[15,4]],'#694799');poly([[17,-3],[19,-5],[22,0],[19,5],[17,3]],'#bc9bfa');poly([[19,-4],[21,0],[19,2]],'#f1e6ff');rect(14,-2,2,4,'#e0bd6a')}
 else if(kind==='bow'){poly([[0,-11],[4,-13],[12,-9],[16,0],[12,9],[4,13],[0,11],[9,6],[12,0],[9,-6]],'#755139');poly([[2,-11],[4,-11],[11,-7],[14,0],[11,7],[4,11],[2,11],[10,5],[12,0],[10,-5]],'#d4b271');rect(12,-3,3,6,'#e7c687');ctx.strokeStyle='#f5e8c5';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(4,-12);ctx.lineTo(4,12);ctx.stroke()}
 else if(kind==='dagger'){poly([[0,-2.8],[9,-2.8],[14,0],[9,2.8],[0,2.8]],'#344456');poly([[2,-2],[9,-2],[13,0],[9,2],[2,2]],'#bdd9ec');rect(3,-1.5,6,.8,'#fff');rect(0,-3.5,2,7,'#e2b563');rect(-5,-1,5,2,'#775945');rect(-6,-2,2,4,'#e2b563')}
 else if(kind==='sword'){poly([[0,-2.8],[15,-2.8],[20,0],[15,2.8],[0,2.8]],'#233043');poly([[2,-2],[15,-2],[19,0],[15,2],[2,2]],'#c2e1eb');rect(3,-1.5,12,1,'#e5faff');rect(3,.5,12,1,'#78bde0');rect(0,-4,3,8,'#b27b30');rect(.5,-4,1.5,8,'#ffe29a');rect(-5,-1,5,2,'#855332');rect(-6,-2,2,4,'#e5b85e')}
 else if(kind==='axe'){rect(-5,-1,22,3,'#91623c');rect(10,-8,8,12,'#36485a');rect(11,-7,8,10,'#a7bfcb');rect(18,-6,3,8,'#f2efde');rect(9,-5,3,6,'#d8ad58')}
 else if(kind==='spear'){rect(-7,-1,26,2,'#a47b48');poly([[18,-4],[26,0],[18,4],[15,0]],'#b5e7f0');rect(18,-1,6,2,'#efffff')}
 else{rect(-5,-1,18,3,'#8f603a');rect(10,-5,10,10,'#4a5564');rect(11,-4,8,8,'#adb8c5');rect(13,-6,3,12,'#c6d6dd');rect(9,-1,12,3,'#e0c286')}
}
function drawBattle(now){
 const f=attackFx;
 if(f){
  const p=(now-f.start)/f.ms;
  if(p>=.38&&!f.hit){f.hit=true;sparkBurst(f);magicFx.push({x:f.to.x*T+16,y:f.to.y*T+16,color:'#b5efff',kind:'frost',start:now})}
  if(p<1){
   const sx=f.from.x*T+16,sy=f.from.y*T+16,tx=f.to.x*T+16,ty=f.to.y*T+16;
   const angle=Math.atan2(ty-sy,tx-sx),swing=f.weapon==='spear'?0:(f.weapon==='axe'?1.65:f.weapon==='mace'?1.4:1.1);
   const sweep=-swing+2*swing*Math.min(1,p/.7),extension=f.weapon==='spear'?Math.sin(Math.PI*Math.min(1,p))*16:Math.sin(Math.PI*Math.min(1,p))*5;
   ctx.save();ctx.translate(sx+Math.cos(angle)*(9+extension),sy+Math.sin(angle)*(9+extension));ctx.rotate(angle+sweep);
   ctx.globalAlpha=.45;ctx.strokeStyle=f.color;ctx.lineWidth=4;ctx.beginPath();
   if(f.weapon==='spear'){ctx.moveTo(0,0);ctx.lineTo(29,0)}else{ctx.arc(0,0,19,-.65,.45)}
   ctx.stroke();ctx.globalAlpha=.65;ctx.strokeStyle='#e7faff';ctx.lineWidth=1;ctx.stroke();ctx.globalAlpha=1;drawWeapon(f.weapon);ctx.restore();
   if(p>.38){
    ctx.save();ctx.globalAlpha=Math.max(0,(1-p)*1.4);ctx.strokeStyle=f.color;ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(tx,ty,4+(p-.38)*23,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle='#fff3bf';ctx.font='bold 13px monospace';ctx.textAlign='center';ctx.fillText('-'+f.damage,tx,ty-13-(p-.38)*20);ctx.restore();
   }
  }else attackFx=null;
 }
 particles=particles.filter(q=>now-q.at<q.life);
 for(const q of particles){const age=(now-q.at)/1000;ctx.globalAlpha=1-(now-q.at)/q.life;rect(Math.round(q.x+q.vx*age),Math.round(q.y+q.vy*age+55*age*age),q.size,q.size,q.color)}
 ctx.globalAlpha=1;
}
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
function poly(points,color){ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill()}
function hash(x,y,z=0){return ((Math.imul(x+71,374761393)^Math.imul(y+19,668265263)^Math.imul(z+3,1274126177))>>>0)%997}
const terrain=document.createElement('canvas');terrain.width=W*T*2;terrain.height=H*T*2;
let lastMap=null,torches=[],scenery=[];
function walkable(x,y){return inside(x,y)&&s.map[y][x]===0}
function bakeTerrain(){
 lastMap=s.map;torches=[];scenery=[];const theme=regionSpec(s.depth);
 const g=terrain.getContext('2d');g.setTransform(2,0,0,2,0,0);g.imageSmoothingEnabled=true;
 const R=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 const shade=(x,y,w,h,stops,vertical=true)=>{const a=g.createLinearGradient(x,y,vertical?x:x+w,vertical?y+h:y);for(const [p,c] of stops)a.addColorStop(p,c);g.fillStyle=a;g.fillRect(x,y,w,h)};
 const stone=(x,y,w,h,c,seed)=>{
  if(w<=0||h<=0)return;
  g.save();g.beginPath();g.moveTo(x+Math.min(2,w/4),y);g.lineTo(x+w-Math.min(2,w/4),y);g.quadraticCurveTo(x+w,y,x+w,y+Math.min(2,h/4));g.lineTo(x+w,y+h-Math.min(2,h/4));g.quadraticCurveTo(x+w,y+h,x+w-Math.min(2,w/4),y+h);g.lineTo(x+Math.min(2,w/4),y+h);g.quadraticCurveTo(x,y+h,x,y+h-Math.min(2,h/4));g.lineTo(x,y+Math.min(2,h/4));g.quadraticCurveTo(x,y,x+Math.min(2,w/4),y);g.closePath();g.clip();
  R(x,y,w,h,c);shade(x,y,w,h,[[0,'#f4efe52c'],[.38,'#ffffff05'],[.8,'#11182310'],[1,'#10192342']]);
  R(x+1,y+.5,Math.max(0,w-2),.5,'#ffffff28');
  for(let j=0;j<Math.floor(w*h/13);j++){const q=hash(seed+j*7,j*11,seed%17);R(x+q%Math.max(1,w),y+(q*13)%Math.max(1,h),.45+(q%3)*.25,.45+(q%2)*.25,q%2?'#fff4dc1b':'#18212c20')}
  g.restore();
 };
 R(0,0,W*T,H*T,theme.mortar);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const X=x*T,Y=y*T,v=hash(x,y,s.depth),n=walkable(x,y-1),south=walkable(x,y+1),w=walkable(x-1,y),e=walkable(x+1,y);
  if(!walkable(x,y)){
   R(X,Y,T,T,theme.mortar);
   g.save();g.beginPath();g.rect(X,Y,T,T);g.clip();
   for(let j=0;j<3;j++){
    const yy=Y+j*11+.5,offset=(j%2)*9;
    for(let i=-1;i<3;i++){const xx=X+offset+i*16+.5;stone(xx,yy,15,10,theme.wall[(v+j+i+8)%4],v+j*31+i*7)}
   }
   if(south){shade(X,Y+23,32,9,[[0,'#131d2522'],[1,'#10192385']]);R(X,Y+22,32,1,theme.wall[1])}
   if(n)shade(X,Y,32,5,[[0,'#e2e5df2b'],[1,'#ffffff00']]);
   if(w)shade(X,Y,5,32,[[0,'#e2e5df20'],[1,'#ffffff00']],false);
   if(e)shade(X+27,Y,5,32,[[0,'#ffffff00'],[1,'#111d2944']],false);
   g.restore();
   if(south&&v%5===0)torches.push({x:X+16,y:Y+24});
   // Only wall-mounted decor: no false loot or hazard sprites on walkable cells.
   if((south||w||e)&&v%11===0)scenery.push({x,y,kind:theme.id,seed:v,wall:true});
  }else{
   R(X,Y,T,T,theme.base);
   const k=hash(x,y,s.depth)%5;
   stone(X+.6,Y+.6,30.8,30.8,theme.floor[k],v);
   // Diffuse natural mottling, entirely neutral and without glowing floor decorations.
   const m=g.createRadialGradient(X+8+v%16,Y+8+(v*3)%16,1,X+16,Y+16,23);
   m.addColorStop(0,'#e8dfc51b');m.addColorStop(1,'#e8dfc500');g.fillStyle=m;g.fillRect(X+1,Y+1,30,30);
   if(v%7===0){g.strokeStyle='#28313a30';g.lineWidth=.65;g.beginPath();g.moveTo(X+4,Y+7);g.lineTo(X+11,Y+11);g.lineTo(X+15,Y+20);g.lineTo(X+25,Y+24);g.stroke()}
   if(!n)shade(X,Y,32,9,[[0,'#15232d85'],[.25,'#15232d48'],[1,'#15232d00']]);
   if(!south)shade(X,Y+25,32,7,[[0,'#15232d00'],[1,'#15232d66']]);
   if(!w)shade(X,Y,8,32,[[0,'#15232d66'],[1,'#15232d00']],false);
   if(!e)shade(X+24,Y,8,32,[[0,'#15232d00'],[1,'#15232d66']],false);
  }
 }
 for(const t of torches){
  const light=g.createRadialGradient(t.x,t.y,3,t.x,t.y,58);
  light.addColorStop(0,'rgba('+theme.glow+',.24)');light.addColorStop(.48,'rgba('+theme.glow+',.09)');light.addColorStop(1,'rgba('+theme.glow+',0)');
  g.fillStyle=light;g.fillRect(t.x-58,t.y-58,116,116);
 }
}

function shadow(x,y){ctx.save();ctx.translate(x+16,y+28);ctx.scale(1,.34);const g=ctx.createRadialGradient(0,0,2,0,0,16);g.addColorStop(0,'#050c18bc');g.addColorStop(.6,'#07101a80');g.addColorStop(1,'#07101a00');ctx.fillStyle=g;ctx.fillRect(-16,-16,32,32);ctx.restore()}
function iceFlake(x,y,r,angle=0,color='#dffaff'){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.strokeStyle=color;ctx.lineWidth=.65;
 for(let i=0;i<6;i++){ctx.rotate(Math.PI/3);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-r);ctx.moveTo(-r*.35,-r*.63);ctx.lineTo(0,-r*.35);ctx.lineTo(r*.35,-r*.63);ctx.stroke()}ctx.restore();
}
function allyAura(x,y,kind){
 const p=Date.now()/700,hero=kind==='hero',rgb=hero?'139,221,255':'105,219,255';
 const g=ctx.createRadialGradient(x+16,y+17,2,x+16,y+17,32);
 g.addColorStop(0,'rgba('+rgb+','+(.32+.06*Math.sin(p))+')');g.addColorStop(.55,'rgba('+rgb+',.14)');g.addColorStop(1,'rgba('+rgb+',0)');
 ctx.save();ctx.fillStyle=g;ctx.fillRect(x-16,y-15,64,64);
 ctx.strokeStyle=hero?'#c1f1ff':'#82dfff';ctx.lineWidth=1.5;ctx.globalAlpha=.85;
 ctx.shadowColor=hero?'#9cdfff':'#54dfff';ctx.shadowBlur=5;ctx.beginPath();ctx.ellipse(x+16,y+26,13,5,0,0,Math.PI*2);ctx.stroke();ctx.shadowBlur=0;
 for(let i=0;i<6;i++){const a=p+i*Math.PI/3,xx=x+16+Math.cos(a)*18,yy=y+17+Math.sin(a)*15;if(hero)iceFlake(xx,yy,2.2+(i%2),a);else if(i<4)rect(Math.round(xx),Math.round(yy),2,2,'#d2f8ff')}
 ctx.restore();
}
function sunEmblem(x,y,r,color='#ffe4a0'){
 ctx.save();ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r*.48,0,Math.PI*2);ctx.fill();
 for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.strokeStyle=color;ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*r*.66,y+Math.sin(a)*r*.66);ctx.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);ctx.stroke()}ctx.restore()
}
function specialistArt(x,y,frame){
 const h=s.hero,walk=gait(h),P=poly,R=rect,step=walk.step;
 allyAura(x,y,'hero');shadow(x,y);ctx.save();ctx.translate(x+(walk.face<0?32:0),y-walk.lift);ctx.scale(walk.face*.5,.5);
 if(h.classId==='queen'){
  // Ice monarch, silver gown, flowing dark hair, crystal diadem.
  P([[6,56],[12,38],[20,24],[43,24],[51,37],[59,57],[42,63],[20,63]],'#263d5b');
  P([[10,55],[17,36],[25,28],[39,28],[47,36],[54,56],[40,60],[22,60]],'#7bb8d9');
  P([[13,56],[22,39],[27,35],[25,59]],'#e0f4ff');P([[38,32],[45,36],[51,56],[39,59]],'#3c78a4');
  P([[20,23],[21,11],[31,7],[43,12],[46,28],[48,45],[40,42],[38,27],[25,28],[22,44],[15,45]],'#342b3a');
  P([[24,16],[30,12],[39,15],[42,23],[38,30],[30,32],[24,26]],'#eac3ac');
  R(27,21,3,2,'#23394f');R(36,21,3,2,'#23394f');R(31,27,5,1,'#ab6c77');
  P([[19,15],[17,4],[25,9],[31,1],[37,9],[46,3],[44,16],[32,19]],'#4c8cb5');
  P([[20,14],[20,7],[26,12],[31,3],[36,12],[43,6],[42,14],[32,17]],'#d3f8ff');
  P([[28,13],[32,8],[36,13],[32,17]],'#58c9f5');R(31,12,2,3,'#fff');
  P([[14,31],[21,25],[27,29],[23,36],[15,39]],'#f0f9ff');P([[37,29],[43,25],[50,31],[49,39],[41,36]],'#eef9ff');
  P([[23,32],[32,36],[41,32],[38,43],[32,48],[26,43]],'#416f9c');P([[27,34],[32,29],[37,34],[32,41]],'#b5efff');R(31,33,2,4,'#fff');
  R(19,39,5,9,'#c7e6f5');R(44,39,5,9,'#c7e6f5');
  R(23,58+step,8,3,'#d7efff');R(36,58-step,8,3,'#d7efff');iceFlake(32,52,5,0);
 }else if(h.classId==='wizard'){
  // Tall celestial hat, flowing violet coat, embroidered hem and crystal clasp.
  P([[8,57],[13,38],[20,27],[42,26],[49,38],[55,57],[34,62],[10,61]],'#1b1931');
  P([[12,55],[17,37],[24,28],[39,28],[45,37],[51,56],[34,59],[15,58]],'#513b87');
  P([[17,54],[22,34],[27,32],[25,56]],'#8b6cc2');P([[36,31],[42,34],[46,55],[36,58]],'#39295e');
  R(29,31,3,25,'#b28aeb');R(32,32,1,23,'#e4c8ff');P([[12,55],[34,58],[51,55],[50,58],[34,61],[13,59]],'#d7b56c');
  P([[22,20],[40,20],[43,27],[38,34],[26,33],[20,27]],'#29233a');
  P([[24,22],[38,22],[40,27],[35,31],[27,30]],'#e3b282');R(26,24,3,2,'#372a46');R(35,24,3,2,'#372a46');
  P([[23,29],[29,31],[35,30],[40,28],[36,36],[30,38],[24,35]],'#d1d9ec');
  P([[9,22],[20,16],[22,10],[33,1],[36,10],[43,19],[54,23],[48,27],[14,26]],'#211b36');
  P([[13,22],[23,18],[26,10],[33,4],[35,13],[41,20],[49,23],[45,24],[17,24]],'#6e51a2');
  P([[26,12],[32,5],[32,17],[26,18]],'#ac89e6');R(22,18,20,3,'#e0b975');R(31,18,4,3,'#fff3b7');
  P([[17,34],[23,31],[26,43],[18,47],[13,42]],'#8064b6');P([[39,33],[45,33],[51,43],[45,46]],'#59418d');
  sunEmblem(34,41,5);R(21,58+step,9,3,'#6b527c');R(37,58-step,9,3,'#6b527c');
 }else if(h.classId==='archer'){
  // Forest ranger, feathered hood, leather harness, quiver and separate boots.
  P([[13,22],[33,19],[44,25],[53,51],[40,55],[14,51],[9,39]],'#20362e');
  P([[15,24],[29,22],[40,26],[48,49],[40,52],[15,48]],'#386b48');P([[16,26],[22,25],[25,42],[18,48]],'#75a86b');
  P([[23,44],[32,44],[31,58+step],[20,60+step],[20,56+step]],'#24392d');P([[34,44],[43,43],[46,58-step],[36,60-step]],'#26382e');
  R(21,52+step,9,6,'#946746');R(36,52-step,9,6,'#946746');R(20,57+step,11,3,'#d5b283');R(36,57-step,11,3,'#d5b283');
  P([[20,26],[29,23],[41,25],[46,31],[40,45],[24,46],[18,36]],'#82603c');P([[23,28],[31,26],[40,28],[40,42],[26,43]],'#bd9255');
  P([[24,25],[29,25],[39,43],[34,45]],'#48382c');R(29,40,10,3,'#e1bb72');R(33,39,4,5,'#f6d58c');
  P([[15,19],[19,10],[30,5],[42,10],[48,22],[42,30],[22,30]],'#263c31');P([[18,19],[23,11],[30,8],[40,12],[45,22],[40,27],[23,27]],'#5e9561');
  P([[24,19],[30,15],[38,18],[41,23],[36,28],[27,27]],'#d4aa7c');R(27,21,3,2,'#273b35');R(35,21,3,2,'#273b35');R(31,25,5,1,'#855c42');
  P([[19,12],[11,3],[14,16],[20,19]],'#d9c28a');R(13,7,1,9,'#f3e8b9');
  P([[9,30],[13,15],[18,17],[16,41],[10,44]],'#66452e');for(let i=0;i<3;i++){R(10+i*3,10+i,1,13,'#bf9564');R(9+i*3,8+i,3,4,'#ece4c5')}
  R(17,33,5,10,'#ab8653');R(43,33,5,10,'#ab8653');
 }else{
  // Night blade: fitted charcoal armor, split scarf and silver buckles.
  P([[15,22],[34,19],[46,26],[50,43],[45,55],[34,49],[18,57],[10,50]],'#121d2c');
  P([[16,24],[31,22],[41,26],[44,46],[33,44],[18,53]],'#354e67');
  P([[13,27],[22,25],[23,31],[9,37],[4,34],[10,30]],'#398eae');P([[10,31],[17,31],[15,34],[5,36]],'#72c8e2');
  P([[22,44],[32,44],[30,59+step],[20,61+step]],'#182839');P([[35,44],[43,44],[46,59-step],[35,61-step]],'#182839');
  R(22,49+step,7,7,'#4c6175');R(36,49-step,7,7,'#4c6175');R(20,58+step,11,3,'#8a9eac');R(35,58-step,12,3,'#8a9eac');
  P([[21,28],[30,24],[39,25],[45,31],[40,44],[25,45],[18,36]],'#222f41');P([[24,29],[30,27],[39,29],[40,38],[34,43],[26,41]],'#526e84');
  P([[22,28],[26,27],[36,40],[33,43]],'#8da1ad');R(24,42,16,4,'#213443');R(31,41,5,5,'#c6d8e1');
  P([[17,23],[20,12],[31,4],[42,10],[47,22],[40,30],[24,30]],'#152637');P([[20,21],[24,12],[31,8],[40,13],[44,22],[38,27],[25,27]],'#46677e');
  P([[23,20],[29,17],[37,18],[41,22],[38,27],[26,27]],'#202c40');R(26,21,5,2,'#c6f6ff');R(35,21,4,2,'#c6f6ff');
  P([[22,24],[30,25],[38,24],[41,28],[36,32],[26,31]],'#398eae');
  P([[15,31],[22,29],[23,39],[19,43],[13,39]],'#65899e');P([[40,30],[46,31],[51,39],[45,43],[41,39]],'#65899e');R(14,38,7,5,'#2b384b');R(44,38,7,5,'#2b384b');
 }
 // An equipped armor upgrade remains visually meaningful across every class.
 if(h.armor!=='leather'){const col=armorSpec(h.armor).color;P([[16,30],[20,26],[25,29],[24,34],[17,36]],col);P([[40,29],[45,27],[49,32],[46,36],[41,34]],col);R(19,29,4,1,'#f2e5c6');R(43,30,4,1,'#f2e5c6')}
 ctx.restore();
 if(!attackBusy()){ctx.save();ctx.translate(x+(walk.face<0?7:25),y+21-walk.lift);ctx.scale(walk.face,1);ctx.rotate(h.weapon==='bow'?-.2:-Math.PI*.68);drawWeapon(h.weapon);ctx.restore()}
 poly([[x+16,y-5],[x+20,y-1],[x+16,y+3],[x+12,y-1]],'#36281e');poly([[x+16,y-4],[x+19,y-1],[x+16,y+2],[x+13,y-1]],'#ffe18a');
}
function knightArt(x,y,frame){
 if(s.hero.classId!=='knight'){specialistArt(x,y,frame);return}
 const h=s.hero,knight=h.classId==='knight',co=classSpec(h.classId).color;
 const walk=gait(h);allyAura(x,y,'hero');shadow(x,y);ctx.save();ctx.translate(x+(walk.face<0?32:0),y-walk.lift);ctx.scale(walk.face*.5,.5);
 const P=poly,R=rect,bob=walk.step;
 // 64px artwork in the same logical tile. Dark silhouette, gold edging, layered cloth.
 P([[17,22],[42,21],[48,38],[53,52],[44,59],[25,58],[8,54],[12,38]],'#171a29');
 P([[18,23],[39,23],[44,40],[49,52],[40,55],[26,55],[11,51],[15,38]],knight?'#a52b38':co);
 P([[18,26],[25,25],[24,44],[20,53],[13,50]],knight?'#e65349':co);
 P([[34,27],[41,30],[46,50],[40,54],[31,49]],knight?'#672136':'#304052');
 P([[12,49],[26,54],[40,55],[49,51],[50,54],[40,58],[25,57],[10,53]],'#e4ad48');
 sunEmblem(19,48,5,'#eec466');
 // Boots and articulated legs.
 P([[23,46],[33,47],[33,57+bob],[30,62+bob],[19,62+bob],[19,58+bob],[23,55]],'#172334');
 P([[34,46],[44,45],[44,55],[48,59-bob],[47,62-bob],[36,62-bob],[34,57]],'#172334');
 R(24,48,7,8,'#506680');R(36,48,6,8,'#405773');R(21,58+bob,10,3,'#c18a3a');R(36,58-bob,10,3,'#d5a64d');R(24,58+bob,5,1,'#ffe0a1');R(39,58-bob,5,1,'#ffe0a1');
 // Deep sapphire cuirass with a sun emblem, armor material retained on shoulder plates.
 const armor=knight?(h.armor==='plate'?'#e9c276':h.armor==='chain'?'#b4c9d8':'#c89a50'):armorSpec(h.armor).color;
 P([[20,27],[28,24],[38,24],[46,29],[43,46],[36,51],[24,49],[18,39]],'#141f35');
 P([[23,28],[29,26],[38,26],[43,30],[40,44],[35,48],[25,46],[21,36]],'#214c79');
 P([[25,29],[29,27],[32,29],[28,41],[24,38]],'#4077a5');
 P([[39,28],[43,31],[40,44],[36,46],[37,34]],'#17385e');
 R(25,43,15,4,'#9a602f');R(30,43,6,5,'#e9ba55');R(32,44,2,2,'#fff1af');
 sunEmblem(33,34,7);
 // Sculpted shoulder guards and gauntlets.
 for(const [px,flip] of [[17,false],[39,true]]){
  P([[px-3,29],[px+2,24],[px+9,25],[px+12,29],[px+9,36],[px+1,37],[px-4,34]],'#392a2a');
  P([[px-2,29],[px+2,26],[px+8,26],[px+10,29],[px+7,34],[px+1,35]],armor);
  R(px+1,27,6,2,'#ffe7a1');R(px-1,31,2,4,'#e3aa46');R(px+7,30,2,4,'#80502b');R(px+1,30,6,1,'#f7d68b');R(px+1,33,6,1,'#8d602e');R(px+4,28,2,2,'#fff3c0');R(px+1,26,4,1,'#d2f5ff');
 }
 R(16,36,5,8,'#b77e36');R(18,36,3,3,'#ffdc87');R(44,35,6,9,'#9e692d');R(45,36,3,4,'#f7ca74');
 // Helmet with crimson crest; other classes retain their distinct colored hoods.
 if(knight){
  P([[23,9],[22,5],[17,2],[10,3],[5,9],[3,16],[9,18],[13,11],[20,10]],'#421c2d');
  P([[22,7],[17,4],[11,5],[6,11],[6,15],[10,14],[15,8]],'#c5323d');P([[21,7],[17,5],[12,6],[8,11],[9,12],[14,8]],'#ed6949');R(8,13,3,1,'#ffba72');
  R(11,5,6,2,'#f46d4b');R(6,11,3,3,'#eea14f');
  P([[18,13],[22,8],[31,5],[40,8],[46,14],[47,25],[42,31],[23,31],[17,24]],'#17243a');
  P([[21,14],[25,9],[32,8],[39,10],[43,14],[44,23],[39,28],[25,28],[20,23]],'#708da5');
  P([[23,14],[26,10],[32,9],[35,11],[29,13],[25,19],[22,18]],'#dae5e7');
  P([[37,11],[42,15],[44,23],[40,26],[38,23],[39,16]],'#3c5574');
  P([[20,18],[25,16],[31,18],[36,13],[42,16],[44,20],[39,22],[34,20],[31,24],[27,20],[20,21]],'#ce9438');
  P([[23,18],[28,18],[31,20],[36,16],[40,17],[41,19],[37,19],[31,23],[28,20]],'#ffe4a0');
  P([[24,22],[30,23],[34,22],[40,22],[39,27],[35,29],[29,29],[25,26]],'#292a38');
  P([[24,22],[30,23],[34,22],[40,22],[38,27],[34,29],[29,28],[25,26]],'#bb8a59');R(25,23,4,2,'#f5d4a1');R(36,23,3,2,'#e8b986');R(28,23,2,2,'#302837');R(35,23,2,2,'#302837');R(32,24,2,2,'#f8d6a0');R(30,27,5,1,'#70472f');R(22,13,3,4,'#f5e5b7');R(39,13,2,4,'#d6b476');R(30,9,5,1,'#e0f7ff');R(24,11,2,1,'#d2f4ff');R(40,19,1,2,'#a6d9f2');
 }else{
  P([[17,24],[20,12],[27,7],[35,5],[43,11],[47,24],[40,30],[25,30]],'#19243b');
  P([[20,22],[23,12],[29,9],[35,8],[42,13],[44,23],[39,28],[25,28]],co);
  P([[24,18],[29,15],[36,15],[41,19],[39,27],[26,27]],'#263044');
  R(27,20,4,2,'#ffe8a2');R(35,20,4,2,'#ffe8a2');R(30,24,5,2,'#ab8771');
 }
 // Shield, embossed gold rim and enamel.
 P([[5,33],[12,29],[21,31],[23,37],[20,47],[13,53],[5,46],[2,38]],'#302832');
 P([[6,34],[12,31],[20,33],[20,38],[18,45],[13,49],[7,44],[4,38]],'#e1ac4f');
 P([[8,35],[13,33],[18,35],[18,40],[16,44],[13,46],[9,43],[6,38]],'#244a72');
 R(12,35,2,10,'#ffe28d');R(9,38,8,2,'#ffe28d');R(6,34,3,2,'#fff0b3');R(8,43,2,2,'#83b2db');R(17,36,2,2,'#83b2db');sunEmblem(13,40,5,'#ffe28d');
 ctx.restore();
 if(!attackBusy()){ctx.save();ctx.translate(x+(walk.face<0?7:25),y+21-walk.lift);ctx.scale(walk.face,1);ctx.rotate(-Math.PI*.68);drawWeapon(h.weapon);ctx.restore()}
 poly([[x+16,y-5],[x+20,y-1],[x+16,y+3],[x+12,y-1]],'#36281e');poly([[x+16,y-4],[x+19,y-1],[x+16,y+2],[x+13,y-1]],'#ffe18a');
}
function leopardArt(w,frame,tame){
 const p=tame?actorPosition(w):w,x=p.x*T,y=p.y*T,walk=tame?gait(w):{face:1,step:0,lift:0};
 if(tame)allyAura(x,y,'wolf');shadow(x,y);ctx.save();
 let ox=0,oy=0;if(tame&&wolfFx){const t=(Date.now()-wolfFx.start)/240;if(t>=0&&t<1){ox=(wolfFx.to.x-wolfFx.from.x)*Math.sin(Math.PI*t)*8;oy=(wolfFx.to.y-wolfFx.from.y)*Math.sin(Math.PI*t)*8}}
 ctx.translate(x+ox+(walk.face<0?32:0),y+oy-walk.lift);ctx.scale(walk.face*.5,.5);
 const P=poly,R=rect,step=walk.step,coat=tame?'#e0ebf4':'#a7b5c6',shade='#7694ac',spot='#324a63';
 // Rounded feline ears, broad face, long thick ringed tail, rosette markings.
 ctx.lineCap='round';ctx.strokeStyle='#26394f';ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(18,37);ctx.bezierCurveTo(-5,37,-2,13,8,15);ctx.stroke();
 ctx.strokeStyle=coat;ctx.lineWidth=7;ctx.stroke();for(let i=0;i<3;i++)R(2+i*2,17+i*6,5,3,spot);
 P([[11,30],[23,23],[37,23],[43,18],[47,11],[54,10],[60,15],[61,23],[65,28],[61,39],[50,42],[47,55-step],[39,58-step],[35,53],[35,45],[24,46],[20,57+step],[11,57+step],[11,51],[15,42],[8,37]],'#26394f');
 P([[13,31],[24,25],[37,26],[44,21],[50,14],[56,14],[60,20],[61,28],[61,35],[52,39],[45,42],[43,53-step],[39,54-step],[38,44],[24,43],[18,54+step],[14,54+step],[17,40],[12,37]],coat);
 P([[16,36],[25,39],[35,38],[45,35],[45,42],[36,44],[24,43],[18,40]],shade);
 P([[20,28],[30,26],[40,28],[34,33],[22,34]],'#f6fbff');
 // Round ears and face details.
 P([[43,19],[42,11],[48,7],[53,10],[53,18]],spot);P([[45,15],[46,11],[50,11],[51,16]],'#c6aab3');
 P([[55,17],[56,10],[61,10],[64,15],[61,21]],spot);R(58,13,3,4,'#d2b9c3');
 P([[43,22],[49,16],[57,17],[63,24],[64,32],[60,38],[50,39],[43,34]],coat);
 P([[47,30],[53,27],[60,29],[63,33],[59,37],[50,36]],'#f8fcff');
 R(49,25,4,3,spot);R(50,25,2,2,tame?'#63dcff':'#d6b66e');R(58,24,3,3,spot);R(59,24,1,2,'#83e7ff');R(61,31,3,2,'#354355');R(56,35,5,1,'#637487');
 for(const [a,b] of [[15,30],[23,28],[31,31],[18,38],[28,39],[36,34],[40,27],[46,19],[55,20],[47,33],[42,47],[16,49]]){R(a,b,4,3,spot);R(a+1,b+1,2,1,shade)}
 R(12,55+step,8,3,'#f1f7ff');R(38,55-step,8,3,'#f1f7ff');
 if(tame){P([[41,34],[47,38],[51,37],[50,40],[46,42],[40,38]],'#d2ae63');P([[46,40],[49,43],[46,47],[43,43]],'#8ceaff');R(45,42,2,2,'#f0ffff')}
 ctx.restore();
 if(tame){iceFlake(x+16,y-2,3,Date.now()/1000);rect(x+4,y+2,24,3,'#253341');rect(x+5,y+3,Math.round(22*w.hp/w.max),1,'#8fe9b0')}
}
function wolfArt(w,frame,tame){
 if(w.species==='leopard'){leopardArt(w,frame,tame);return}
 const p=tame?actorPosition(w):w,x=p.x*T,y=p.y*T;if(tame)allyAura(x,y,'wolf');shadow(x,y);ctx.save();
 let ox=0,oy=0;if(tame&&wolfFx){const p=(Date.now()-wolfFx.start)/240;if(p<1){ox=(wolfFx.to.x-wolfFx.from.x)*Math.sin(Math.PI*p)*8;oy=(wolfFx.to.y-wolfFx.from.y)*Math.sin(Math.PI*p)*8}}
 const walk=tame?gait(w):{face:1,step:0,lift:0};ctx.translate(x+ox+(walk.face<0?32:0),y+oy-walk.lift);ctx.scale(walk.face*.5,.5);const P=poly,R=rect,bob=walk.step;
 const fur=tame?'#dcebf3':'#8597a7',mid=tame?'#96b5d1':'#647587',shade=tame?'#506e95':'#384c60',bright=tame?'#fffaf0':'#b5c4cd';
 // Layered silver fur, upright ears, distinct paws and curled tail.
 P([[5,27],[0,18],[5,12],[10,17],[12,26],[21,25],[34,20],[40,13],[43,5],[48,12],[54,7],[57,18],[61,25],[64,29],[61,37],[53,39],[49,47],[48,57],[40,59],[37,52],[35,47],[23,48],[21,57],[12,59],[10,54],[12,42],[7,36]],'#24354c');
 P([[5,27],[3,20],[6,16],[10,23],[14,30],[22,28],[36,23],[43,20],[49,26],[53,35],[47,44],[42,48],[39,55],[35,50],[22,44],[18,54],[13,56],[14,43],[10,35]],shade);
 P([[11,31],[15,26],[22,27],[34,21],[43,24],[47,34],[42,42],[34,46],[25,44],[19,46],[16,53],[14,49],[16,40]],fur);
 P([[13,30],[21,28],[29,26],[35,22],[39,24],[33,31],[25,30],[20,35],[14,34]],bright);
 P([[27,36],[39,33],[44,39],[39,46],[28,43]],mid);
 P([[35,28],[39,17],[42,8],[48,17],[54,10],[55,20],[60,25],[62,29],[58,35],[51,37],[48,44],[43,40]],fur);
 P([[42,9],[45,15],[44,19],[40,18]],shade);P([[54,11],[54,19],[50,19]],shade);
 P([[38,22],[43,19],[48,22],[45,28],[41,28]],bright);P([[51,22],[56,25],[59,29],[56,34],[49,35]],bright);
 P([[46,33],[51,29],[58,29],[62,30],[59,34],[53,36]],mid);
 R(49,24,4,3,'#26344a');R(50,24,2,2,tame?'#69dafa':'#c3e7f5');R(50,24,1,1,'#fff7d3');R(60,29,3,2,'#24354c');R(54,34,5,1,'#59677e');
 for(let i=0;i<4;i++){R(17+i*4,33+(i%2)*2,3,1,bright);R(22+i*4,39+(i%2),2,1,mid)}P([[5,19],[7,17],[10,24],[14,28],[10,28],[6,24]],bright);R(42,14,2,4,tame?'#e5b9ae':mid);R(51,15,2,3,tame?'#e5b9ae':mid);R(14,51+bob,6,5,fur);R(13,55+bob,8,2,bright);R(40,47,6,8-bob,fur);R(39,54-bob,9,3,bright);
 if(tame){P([[37,33],[43,36],[49,33],[49,37],[43,41],[37,38]],'#c28e3b');R(40,36,6,2,'#ffe4a0');P([[43,39],[46,42],[43,46],[40,42]],'#9cf0ff');R(42,41,2,2,'#f0ffff');ctx.save();ctx.strokeStyle='#81dfff';ctx.globalAlpha=.7;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(12,25,12,Math.PI*.8,Math.PI*1.8);ctx.stroke();ctx.restore();}
 ctx.restore();
 if(tame){poly([[x+16,y-4],[x+19,y-1],[x+16,y+2],[x+13,y-1]],'#8eeaff');rect(x+4,y+2,24,3,'#253341');rect(x+5,y+3,Math.round(22*w.hp/w.max),1,'#8fe9b0')}
}
function foePalette(e){
 return e.boss?['#d9b77c','#ff8b47','#bf8dff'][e.variant%3]:['#8be2a2','#c18deb','#e4d3b4','#aa93ff','#a8bbcb'][e.kind]||'#8be2a2'
}
function foeAttack(e,target,damage,mode='melee'){
 if(!isVisible(e.x,e.y)&&!isVisible(target.x,target.y))return;
 foeFx.push({enemy:e,from:{x:e.x,y:e.y},to:{x:target.x,y:target.y},damage:Math.max(0,damage||0),color:foePalette(e),mode,at:Date.now()});
}
function drawFoeEffects(now){
 foeFx=foeFx.filter(f=>now-f.at<490);
 for(const f of foeFx){
   const p=Math.max(0,(now-f.at)/490),sx=f.from.x*T+16,sy=f.from.y*T+16,tx=f.to.x*T+16,ty=f.to.y*T+16;
   ctx.save();
   if(f.mode==='ranged'){
     const t=Math.min(1,p*2.4),x=sx+(tx-sx)*t,y=sy+(ty-sy)*t;
     const g=ctx.createRadialGradient(x,y,1,x,y,10);g.addColorStop(0,f.color);g.addColorStop(1,'rgba(70,50,160,0)');
     ctx.fillStyle=g;ctx.fillRect(x-10,y-10,20,20);rect(x-2,y-2,4,4,'#efe4ff');
   }else if(p<.5){
     const angle=Math.atan2(ty-sy,tx-sx);ctx.translate(sx+(tx-sx)*.6,sy+(ty-sy)*.6);ctx.rotate(angle);
     ctx.strokeStyle=f.color;ctx.globalAlpha=1-p*2;ctx.lineWidth=f.mode==='boss'?4:2;ctx.beginPath();ctx.arc(0,0,15,-1+p,1+p);ctx.stroke();
     ctx.rotate(-angle);ctx.translate(-(sx+(tx-sx)*.6),-(sy+(ty-sy)*.6));
   }
   if(p>.24){ctx.globalAlpha=Math.max(0,1-p);ctx.strokeStyle=f.color;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(tx,ty,4+p*14,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle=f.damage?'#ff9c99':'#a8cbd8';ctx.font='bold 12px monospace';ctx.textAlign='center';ctx.fillText(f.damage?'-'+f.damage:'0',tx,ty-12-p*12);
    for(let i=0;i<5;i++){const a=i*1.257+p*2;rect(tx+Math.cos(a)*p*20,ty+Math.sin(a)*p*20,2,2,f.color)}
   }ctx.restore();
 }
}
function monsterArt(e,frame){
 const now=Date.now(),pos=actorPosition(e,now),x=pos.x*T,y=pos.y*T,f=foeFx.find(a=>a.enemy===e&&a.mode!=='ranged'&&now-a.at<230);
 const l=f?Math.sin(Math.PI*(now-f.at)/230)*.24:0,flash=enemyHit&&enemyHit.enemy===e&&now>=enemyHit.start&&now<enemyHit.until;
 shadow(x,y);
 if(e.boss){
   const g=ctx.createRadialGradient(x+16,y+16,2,x+16,y+16,25);
   g.addColorStop(0,e.variant%3===0?'#d6b77744':e.variant%3===1?'#ff592955':'#a16aff55');g.addColorStop(1,'#00000000');ctx.fillStyle=g;ctx.fillRect(x-9,y-9,50,50);
 }
 ctx.save();ctx.translate(x+(f?(f.to.x-e.x)*T*l:0)+(flash?Math.sin(now/18)*2:0),y+(f?(f.to.y-e.y)*T*l:0));
 if(flash)ctx.globalAlpha=.65+Math.abs(Math.sin(now/18))*.35;
 ctx.scale(.5,.5);const P=poly,R=rect,bob=frame%2;
 if(e.boss){
   const v=e.variant%3;
   if(v===0){
    // Monumental stone guardian: angular shoulders, engraved armor, amber core.
    P([[4,20],[14,10],[25,12],[32,3],[42,10],[51,9],[60,21],[58,47],[48,59],[37,59],[32,50],[26,59],[12,59],[5,47]],'#20252f');
    P([[7,22],[16,15],[25,17],[27,37],[20,47],[9,42]],'#6f8791');P([[39,17],[49,14],[57,23],[55,42],[43,46],[37,36]],'#84959b');
    P([[23,24],[40,24],[46,39],[41,49],[25,49],[19,39]],'#526675');
    P([[22,11],[28,7],[37,7],[43,13],[42,25],[37,29],[26,28],[21,23]],'#8d9da4');
    P([[23,14],[28,10],[36,10],[39,13],[35,16],[26,16]],'#d2dfe1');R(24,18,15,6,'#34414e');R(26,19,4,3,'#ffd786');R(35,19,4,3,'#ffd786');
    P([[25,34],[32,29],[40,35],[37,42],[28,42]],'#342e31');P([[28,35],[32,32],[37,35],[35,39],[29,39]],'#ffe0a0');
    R(10,24,9,3,'#b5c5c8');R(45,24,9,3,'#c5d0d1');R(13,45,11,12,'#637b89');R(40,45,11,12,'#637b89');R(12,56,14,3,'#aebfc1');R(39,56,14,3,'#aebfc1');
    for(const [a,b] of [[15,29],[47,28],[26,45]]){R(a,b,2,7,'#344653');R(a+2,b+5,5,2,'#344653');R(a+4,b+7,2,3,'#d9b77c')}
   }else if(v===1){
    // Fire lord: obsidian armor, curved horns, molten cracks and flame mantle.
    P([[5,37],[2,21],[12,25],[8,7],[21,16],[26,5],[32,13],[39,3],[45,18],[56,8],[52,26],[62,20],[59,41],[50,56],[14,59]],'#662937');
    P([[7,39],[12,25],[19,33],[20,17],[28,26],[34,15],[42,28],[48,19],[48,35],[57,30],[53,45],[43,55],[17,54]],'#d95032');
    P([[13,41],[22,30],[42,30],[51,42],[43,57],[33,51],[22,57]],'#302b39');
    P([[20,16],[26,12],[38,12],[44,18],[44,29],[38,35],[26,34],[19,28]],'#362e3b');
    P([[19,19],[11,13],[10,3],[17,8],[21,13],[26,15]],'#f39a4b');P([[43,19],[51,13],[53,2],[47,8],[42,12],[38,15]],'#ffc171');
    P([[23,20],[29,16],[38,16],[42,21],[39,29],[33,31],[25,27]],'#885046');R(25,22,5,3,'#fff0a1');R(35,22,5,3,'#fff0a1');R(29,28,7,2,'#ff9c57');
    P([[24,36],[32,31],[40,36],[36,44],[29,44]],'#f16c35');P([[29,36],[33,34],[36,38],[32,41]],'#fff3b3');
    R(14,37,5,14,'#ff8b47');R(45,37,5,14,'#ff8b47');R(19,49,5,9,'#a64d38');R(40,49,6,9,'#a64d38');
    for(let i=0;i<5;i++)R(9+i*11,8+(frame+i)%4*3,2,4,i%2?'#ffe58a':'#ff8e4a');
   }else{
    // Shadow king: spectral robes, violet crown, luminous eyes and floating crystal.
    P([[8,52],[15,28],[20,18],[23,8],[30,12],[33,3],[39,12],[46,6],[44,21],[51,31],[57,54],[42,60],[31,54],[19,61]],'#20172f');
    P([[12,51],[20,31],[26,23],[41,23],[48,32],[53,52],[43,56],[33,49],[21,57]],'#563981');
    P([[18,48],[25,30],[29,26],[26,49],[21,55]],'#9971c6');P([[40,27],[45,32],[50,52],[43,54],[39,46]],'#322456');
    P([[20,14],[20,4],[27,12],[33,3],[40,12],[48,4],[45,19]],'#ae85ea');
    P([[23,15],[27,12],[33,16],[40,12],[43,16],[42,21],[24,21]],'#e7c9ff');
    P([[23,20],[28,17],[38,17],[44,22],[40,32],[28,32],[22,27]],'#271e41');R(26,23,5,3,'#e7baff');R(36,23,5,3,'#e7baff');
    P([[27,38],[33,31],[39,38],[33,47]],'#9f70df');P([[31,36],[34,34],[36,38],[33,43]],'#e9d1ff');
    for(let i=0;i<4;i++){let xx=8+i*15;R(xx,22+(frame+i)%3*4,3,3,'#cda1ff')}
   }
 }else if(e.kind===2){
   // Bone warrior, iron breastplate and chipped blade.
   P([[18,8],[26,3],[39,4],[46,12],[45,28],[39,33],[25,33],[18,26]],'#393d43');
   P([[21,10],[27,6],[38,7],[43,13],[42,25],[36,29],[27,29],[21,24]],'#e0d8c0');
   R(22,11,7,3,'#faf1d7');R(25,16,6,5,'#363344');R(35,16,6,5,'#363344');R(31,22,4,4,'#6d655d');R(26,27,13,2,'#857d71');
   P([[19,34],[28,31],[39,31],[47,36],[42,48],[25,49]],'#47576a');R(29,33,9,13,'#9ba8ad');for(let i=0;i<3;i++)R(26,35+i*4,15,2,'#d7cdb6');
   R(14,33,5,15,'#c6bba4');R(44,34,6,14,'#d1c6b0');R(23,48,7,12,'#d0c4ad');R(36,48,7,12,'#d0c4ad');R(20,58,11,3,'#eee3cc');R(36,58,11,3,'#eee3cc');
   P([[47,41],[50,14],[55,9],[57,16],[53,42]],'#a2b4bf');R(48,39,10,4,'#aa8b4e');R(51,43,3,8,'#624a3c');
 }else if(e.kind===3){
   // Dark mage, embroidered robe, hood and glowing staff.
   P([[8,57],[14,37],[20,24],[22,12],[32,4],[43,11],[46,26],[51,39],[56,57],[32,61]],'#2a203e');
   P([[12,54],[20,34],[28,27],[37,27],[44,35],[51,54],[33,57]],'#68478e');P([[20,51],[26,31],[30,29],[29,51],[25,56]],'#9a6ec1');
   P([[19,20],[22,12],[32,5],[43,13],[46,22],[38,29],[26,29]],'#a17bc9');P([[23,20],[28,15],[37,15],[42,21],[38,27],[27,27]],'#272039');R(27,20,4,3,'#c8eaff');R(35,20,4,3,'#c8eaff');
   R(31,32,3,16,'#d7ad62');R(27,37,11,2,'#dfbc7d');R(49,17,4,39,'#936746');P([[45,11],[50,5],[56,8],[58,15],[53,21],[47,18]],'#8564bf');R(49,10,6,6,frame%2?'#ddf6ff':'#a6b3ff');
 }else if(e.kind===4){
   // Heavy stone golem with layered boulders and glowing fractures.
   P([[6,19],[14,12],[22,16],[25,5],[39,5],[44,15],[52,12],[60,23],[57,44],[48,49],[47,60],[35,60],[32,50],[28,60],[15,60],[14,47],[5,42]],'#293741');
   P([[8,22],[16,16],[23,20],[22,39],[14,44],[8,37]],'#778b96');P([[43,20],[50,16],[57,23],[54,40],[45,44],[40,36]],'#81929a');P([[24,21],[39,21],[44,33],[39,48],[25,48],[20,35]],'#526a79');
   P([[25,10],[31,7],[39,9],[42,17],[38,24],[26,24],[22,18]],'#9caeb3');R(26,15,4,3,'#ffc06b');R(35,15,4,3,'#ffc06b');R(28,21,9,2,'#4b5b64');R(25,29,3,11,'#2e3c4b');R(28,36,10,3,'#2e3c4b');R(36,39,2,5,'#e9ae63');R(12,23,8,3,'#b1bec2');R(46,23,7,3,'#b1bec2');R(17,49,10,9,'#718896');R(37,49,10,9,'#718896');
 }else if(e.kind===1){
   const flap=Math.round(Math.sin(now/100)*7);
   P([[1,10+flap],[12,12],[25,23],[32,17],[39,23],[52,12],[63,10+flap],[59,44],[49,36],[41,48],[32,42],[23,48],[15,36],[5,44]],'#30233f');
   P([[5,15+flap],[15,17],[26,27],[18,34],[12,29],[8,36]],'#865ab2');P([[59,15+flap],[49,17],[38,27],[46,34],[52,29],[56,36]],'#865ab2');
   P([[7,16+flap],[17,23],[23,27],[15,25]],'#c08cdb');P([[57,16+flap],[47,23],[41,27],[49,25]],'#c08cdb');P([[23,22],[25,12],[30,18],[35,18],[40,12],[42,23],[44,34],[39,43],[25,43],[20,34]],'#77518d');R(25,29,5,4,'#ffc97b');R(35,29,5,4,'#ffc97b');R(29,37,7,3,'#36263f');R(30,39,2,4,'#ead8d5');R(34,39,2,4,'#ead8d5');
 }else{
   const j=Math.round(Math.sin(now/240)*2);
   P([[4,48],[6,35],[14,24+j],[24,18+j],[41,19+j],[53,29],[60,44],[56,54],[15,57]],'#1e4a3b');P([[8,46],[11,34],[20,25+j],[39,24+j],[51,32],[56,45],[51,51],[17,53]],'#3ea36c');
   P([[13,35],[21,27+j],[38,26+j],[48,32],[43,35],[25,32],[18,39]],'#89df96');R(17,35,5,4,'#c8f8b9');R(23,40,5,5,'#193b38');R(40,40,5,5,'#193b38');R(29,49,10,2,'#24674c');R(10,46,4,2,'#7bd293');R(48,47,4,2,'#7bd293');
 }
 ctx.restore();
 if(!e.boss&&e.frozen>0){magicRing(x+16,y+17,13,'#b6efff',1,.75);iceFlake(x+16,y-4,3,0);}
 const max=e.maxHp||Math.min(2+s.depth,8),hp=Math.max(0,Math.min(24,Math.round(24*e.hp/max)));
 rect(x+3,y+1,26,4,'#25212d');rect(x+4,y+2,hp,2,e.boss?'#ffbb52':'#ef7768');
 if(e.boss){rect(x+3,y,26,1,foePalette(e));if(e.charge){rect(x+14,y-6,4,4,'#ffce72');rect(x+15,y-1,2,1,'#ffce72')}}
}
// Rendering-only interpolation: logical turns, collisions and saves remain grid based.
const zoomLevels=[1,1.5,2,2.5];
let zoomIndex=0,motionFloor=null,motionTracks=new WeakMap(),camera={x:0,y:0,z:1},frostTrail=[];
try{const z=Number(localStorage.getItem('sun-pixel-zoom-v1'));if(Number.isInteger(z)&&z>=0&&z<zoomLevels.length)zoomIndex=z}catch(e){}
function actorPosition(a,now=Date.now()){
 if(motionFloor!==s){motionFloor=s;motionTracks=new WeakMap();frostTrail=[]}
 let p=motionTracks.get(a);
 if(!p){p={x:a.x,y:a.y,fx:a.x,fy:a.y,at:now,face:1,walking:false};motionTracks.set(a,p)}
 function sample(){const t=Math.max(0,Math.min(1,(now-p.at)/135)),q=t*t*(3-2*t);return {x:p.fx+(p.x-p.fx)*q,y:p.fy+(p.y-p.fy)*q}}
 if(p.x!==a.x||p.y!==a.y){
  const old=sample(),near=Math.max(Math.abs(p.x-a.x),Math.abs(p.y-a.y))<=1;
  if(a===s.hero&&near){frostTrail.push({x:old.x*T+16,y:old.y*T+26,at:now});if(frostTrail.length>12)frostTrail.shift()}
  if(a.x!==p.x)p.face=a.x>p.x?1:-1;p.walking=near;p.fx=near?old.x:a.x;p.fy=near?old.y:a.y;p.x=a.x;p.y=a.y;p.at=now;
 }
 return sample();
}
function drawFrostTrail(now){
 frostTrail=frostTrail.filter(f=>now-f.at<700);
 for(const f of frostTrail){const p=Math.max(0,(now-f.at)/700);if(!isVisible(Math.floor(f.x/T),Math.floor(f.y/T)))continue;
 ctx.save();ctx.globalAlpha=(1-p)*.65;glowOrb(f.x,f.y,9+5*p,'#88d9ff',.45*(1-p));iceFlake(f.x,f.y,3+p*2,p*2);iceFlake(f.x-5,f.y-3-p*7,1.7,p);iceFlake(f.x+5,f.y-4-p*5,1.5,-p);ctx.restore()
 }
}
function gait(a,now=Date.now()){
 const p=motionTracks.get(a),t=p?Math.max(0,Math.min(1,(now-p.at)/135)):1;
 const moving=!!p&&p.walking&&t<1;
 return {face:p?.face||1,step:moving?Math.round(Math.sin(t*Math.PI*2)*3):0,lift:moving?Math.sin(t*Math.PI)*.8:0};
}
function cameraFor(pos,z){
 return {z,x:Math.max(0,Math.min(W*T-W*T/z,(pos.x+.5)*T-W*T/(2*z))),y:Math.max(0,Math.min(H*T-H*T/z,(pos.y+.5)*T-H*T/(2*z)))};
}
function changeZoom(n){
 zoomIndex=Math.max(0,Math.min(zoomLevels.length-1,n));
 try{localStorage.setItem('sun-pixel-zoom-v1',String(zoomIndex))}catch(e){}
 zoomUI();drawWorld();
}
function zoomUI(){
 $('zoomOut').disabled=zoomIndex===0;$('zoomIn').disabled=zoomIndex===zoomLevels.length-1;
 $('zoomReset').textContent=Math.round(zoomLevels[zoomIndex]*100)+'%';
 for(const id of ['zoomOut','zoomIn','zoomReset']){$(id).title=tr(id);$(id).setAttribute('aria-label',tr(id))}
 $('miniMap').setAttribute('aria-label',tr('minimap'));
}
function drawMini(){
 const mc=$('miniMap'),m=mc.getContext('2d');if(!m)return;
 const tw=mc.width/W,th=mc.height/H;
 m.fillStyle='#080e18';m.fillRect(0,0,mc.width,mc.height);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  if(!isSeen(x,y))continue;
  m.fillStyle=s.map[y][x]?'#3c4a55':isVisible(x,y)?'#a4a398':'#666b6d';
  m.fillRect(x*tw,y*th,tw-1,th-1);
 }
 const mark=(a,color,size=.48)=>{if(!a||!isSeen(a.x,a.y))return;m.fillStyle=color;m.fillRect((a.x+.5-size/2)*tw,(a.y+.5-size/2)*th,tw*size,th*size)};
 for(const d of s.doors)if(!d.open)mark(d,'#e0a25e',.7);
 for(const t of s.traps)if(!t.spent)mark(t,hazardColor(t),.7);
 for(const t of s.regionTiles)if(!t.spent)mark(t,hazardColor(t),.65);
 for(const a of s.chests)if(!a.open)mark(a,'#d4ad62');
 for(const a of s.items)if(isVisible(a.x,a.y))mark(a,lootVisual(a).color,.58);
 mark(s.stairs,bossAlive()?'#d87879':'#e6edf4',.75);
 if(s.merchant&&isVisible(s.merchant.x,s.merchant.y))mark(s.merchant,'#c19bea');
 if(s.lab&&isVisible(s.lab.x,s.lab.y))mark(s.lab,'#79c6a0');
 for(const e of s.enemies)if(isVisible(e.x,e.y))mark(e,e.boss?'#ff7649':'#e7848b',e.boss?.8:.46);
 const w=livingWolf();if(w&&isVisible(w.x,w.y))mark(w,'#82e5ff',.78);
 mark(s.hero,'#ffda65',.85);
 if(camera.z>1){m.strokeStyle='#f5da94';m.lineWidth=1.5;m.strokeRect(camera.x/T*tw+.75,camera.y/T*th+.75,mc.width/camera.z-1.5,mc.height/camera.z-1.5)}
}
function miniTileAt(e){
 const m=$('miniMap'),r=m.getBoundingClientRect();if(!r.width||!r.height)return null;
 const x=Math.floor((e.clientX-r.left)/r.width*W),y=Math.floor((e.clientY-r.top)/r.height*H);
 return inside(x,y)?{x,y}:null;
}
function drawScenery(now){
 const theme=regionSpec(s.depth);
 for(const a of scenery){
  if(!isVisible(a.x,a.y))continue;
  const x=a.x*T,y=a.y*T,p=now/900+a.seed,wall=a.wall;
  // Floor decorations never cover interactive objects or occupied tiles.
  if(!wall&&[s.hero,s.stairs,s.merchant,s.lab,s.wildWolf,livingWolf(),...s.enemies,...s.items,...s.traps,...s.chests,...s.doors,...s.regionTiles].some(o=>o&&o.x===a.x&&o.y===a.y))continue;
  if(!wall&&s.secret?.open&&s.secret.treasure.x===a.x&&s.secret.treasure.y===a.y)continue;
  ctx.save();ctx.translate(x,y);
  if(a.kind==='ruins'||a.kind==='forest'){
   const sway=Math.sin(p)*1.5;
   if(wall){
    for(let i=0;i<5;i++){const xx=5+Math.sin(p+i*.8)*1.4+i*.6,yy=5+i*4;rect(xx,yy,1.5,5,'#394d35');poly([[xx,yy],[xx-3,yy-2],[xx-5,yy+1],[xx-2,yy+4]],'#64874b');poly([[xx+1,yy+2],[xx+5,yy-1],[xx+6,yy+2],[xx+2,yy+4]],'#8aa762')}
   }else{
    rect(10,27,12,2,'#34413188');rect(15,14,1.5,13,'#527640');poly([[16,20],[6+sway,11],[3+sway,6],[11+sway,9],[16,15]],'#679d53');poly([[16,16],[24+sway,6],[29+sway,5],[26+sway,12],[16,20]],'#99c66e');rect(14,9,3,4,'#e8c76a');
   }
   if(a.kind==='forest'){const px=16+Math.sin(p*1.3)*10,py=16+Math.cos(p)*8;rect(px,py,1.5,1.5,'#eaffad');ctx.globalAlpha=.25;rect(px-1,py-1,3.5,3.5,'#b5ed81')}
  }else if(a.kind==='ice'){
   const yy=wall?4:25;poly([[5,yy],[9,yy+(wall?13:-15)],[12,yy],[10,yy+(wall?7:-6)]],'#6fb9d5');poly([[13,yy],[17,yy+(wall?18:-21)],[21,yy],[18,yy+(wall?11:-12)]],'#b8e9f7');poly([[16,yy],[17,yy+(wall?18:-21)],[19,yy]],'#effcff');
   rect(7+(a.seed%12),6+(now/130+a.seed)%19,1,1,'#e3fbff');
  }else if(a.kind==='fire'){
   ctx.globalAlpha=.65;poly([[5,26],[9,18],[13,22],[18,12],[20,19],[27,15],[25,24],[12,28]],'#9c4838');ctx.globalAlpha=1;rect(11,22,5,1,'#ff9c4a');rect(17,19,2,4,'#ffd086');
   for(let i=0;i<3;i++){let q=(now/85+i*11+a.seed)%24;ctx.globalAlpha=1-q/24;rect(7+i*8+Math.sin(p+i)*2,26-q,1.5,1.5,'#ffb25d')}
  }else{
   ctx.globalAlpha=.7+.15*Math.sin(p);poly([[8,26],[13,12],[16,17],[21,5],[26,25],[18,28]],'#665288');poly([[13,25],[21,6],[23,24]],'#b18be8');rect(20,12,1,6,'#ebd6ff');ctx.globalAlpha=.55;rect(5+Math.sin(p)*4,9+Math.cos(p)*4,2,2,'#d1afff')
  }
  ctx.restore();
 }
}
// Atmosphere is presentation only, clipped to visible floor tiles.
function drawAtmosphere(now,hero,theme){
 const icy=theme.id==='ice',ruins=theme.id==='ruins';
 ctx.save();ctx.beginPath();
 const tiles=[];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(!s.map[y][x]&&isVisible(x,y)){
  ctx.rect(x*T,y*T,T,T);tiles.push({x,y});
 }
 if(!tiles.length){ctx.restore();return}
 ctx.clip();
 // Cool ambient shadows and gentle reflections from the hero's frost aura.
 const hx=hero.x*T+16,hy=hero.y*T+28,light=ctx.createRadialGradient(hx,hy,3,hx,hy,72);
 light.addColorStop(0,'#c0f1ff45');light.addColorStop(.35,'#8ac9f01c');light.addColorStop(1,'#86c9ff00');
 ctx.globalCompositeOperation='screen';ctx.fillStyle=light;ctx.fillRect(hx-72,hy-72,144,144);
 for(const t of torches){
  if(!isVisible(Math.floor(t.x/T),Math.floor(t.y/T)))continue;
  const r=58,g=ctx.createRadialGradient(t.x,t.y+16,2,t.x,t.y+16,r);
  g.addColorStop(0,'rgba('+theme.glow+',.23)');g.addColorStop(.35,'rgba('+theme.glow+',.09)');g.addColorStop(1,'rgba('+theme.glow+',0)');
  ctx.fillStyle=g;ctx.fillRect(t.x-r,t.y+16-r,2*r,2*r);
 }
 ctx.globalCompositeOperation='source-over';
 // Low drifting mist, kept beneath actors and item art.
 if(icy||ruins||theme.id==='shadowRealm'){
  for(const a of tiles){
   const n=hash(a.x,a.y,s.depth);if(n%5!==0)continue;
   const x=a.x*T+16+Math.sin(now/2800+n%13)*10,y=a.y*T+25+Math.cos(now/3400+n%9)*4;
   ctx.save();ctx.translate(x,y);ctx.scale(1,.28);
   const g=ctx.createRadialGradient(0,0,1,0,0,38);
   g.addColorStop(0,icy?'#c9f0ff29':theme.id==='shadowRealm'?'#bdacff16':'#a6d9f014');g.addColorStop(1,'#a6d9f000');ctx.fillStyle=g;ctx.fillRect(-38,-38,76,76);ctx.restore();
   if(icy&&n%2===0){ctx.globalAlpha=.55;iceFlake(x,y-5,1.3,now/3000);ctx.globalAlpha=1}
  }
 }
 ctx.restore();
}
// Visual semantics only. No gameplay, discovery, or save state changes.
const groundArtCache=new Map();
function lootVisual(a){
 if(a.kind==='coin')return {id:'coin',key:'gold',color:'#ffda7d',sign:'◆'};
 if(a.kind==='key')return {id:'ironKey',key:'ironKey',color:'#dbe8f1',sign:'◆'};
 if(a.kind==='potion')return {id:'healthPotion',key:'healthPotion',color:'#a2f0b3',sign:'+'};
 if(a.kind==='food')return {id:'ration',key:'ration',color:'#a2f0b3',sign:'+'};
 if(a.kind==='material')return {id:a.materialId,key:a.materialId,color:'#9ee1f4',sign:'◆'};
 if(a.kind==='gear')return {id:a.gearId,key:a.gearId,color:raritySpec(a.rarity).color,sign:'◆'};
 return {id:a.kind,key:a.kind,color:'#d5baff',sign:'✦'};
}
function groundIcon(id){
 if(groundArtCache.has(id))return groundArtCache.get(id);
 const markup=itemArt(id);
 if(!markup.startsWith('<svg')){groundArtCache.set(id,null);return null}
 const img=new Image();
 groundArtCache.set(id,img);
 img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(markup.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" '));
 return img;
}
function tileAura(x,y,color,kind,now){
 ctx.save();
 const pulse=.88+.12*Math.sin(now/440+x*.08+y*.11);
 ctx.globalAlpha=pulse;
 const glow=ctx.createRadialGradient(x+16,y+16,3,x+16,y+16,22);
 glow.addColorStop(0,color+'35');glow.addColorStop(.7,color+'16');glow.addColorStop(1,color+'00');
 ctx.fillStyle=glow;ctx.fillRect(x-2,y-2,36,36);
 if(kind==='danger'||kind==='heal'){
  ctx.fillStyle=color+'20';ctx.fillRect(x+1,y+1,30,30);
  ctx.strokeStyle=color;ctx.lineWidth=1.4;ctx.strokeRect(x+2,y+2,28,28);
  if(kind==='danger'){
   ctx.strokeStyle=color+'85';ctx.lineWidth=.7;
   for(let j=0;j<4;j++){const d=4+j*7;ctx.beginPath();ctx.moveTo(x+d,y+2);ctx.lineTo(x+d-3,y+5);ctx.moveTo(x+d,y+27);ctx.lineTo(x+d-3,y+30);ctx.stroke()}
  }
 }else{
  ctx.fillStyle='#111b24a8';ctx.beginPath();ctx.ellipse(x+16,y+17,13,13,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle=color+'bc';ctx.lineWidth=1;ctx.stroke();
 }
 ctx.restore();
}
function tileBadge(x,y,color,sign){
 ctx.save();ctx.translate(x+25,y+7);ctx.lineWidth=.85;ctx.fillStyle='#17232d';ctx.strokeStyle=color;
 ctx.beginPath();
 if(sign==='!'){ctx.moveTo(0,-5.5);ctx.lineTo(5.7,4.6);ctx.lineTo(-5.7,4.6);ctx.closePath()}
 else if(sign==='◆'){ctx.moveTo(0,-5);ctx.lineTo(5,0);ctx.lineTo(0,5);ctx.lineTo(-5,0);ctx.closePath()}
 else{ctx.arc(0,0,5.1,0,Math.PI*2)}
 ctx.fill();ctx.stroke();ctx.fillStyle=color;
 if(sign==='!'){ctx.fillRect(-.65,-2.4,1.3,3.8);ctx.fillRect(-.65,2.3,1.3,1.2)}
 else if(sign==='+'){ctx.fillRect(-3,-.7,6,1.4);ctx.fillRect(-.7,-3,1.4,6)}
 else if(sign==='◆'){ctx.beginPath();ctx.moveTo(0,-2.5);ctx.lineTo(2.5,0);ctx.lineTo(0,2.5);ctx.lineTo(-2.5,0);ctx.closePath();ctx.fill()}
 else{ctx.beginPath();ctx.moveTo(0,-3.5);ctx.lineTo(1, -1);ctx.lineTo(3.5,0);ctx.lineTo(1,1);ctx.lineTo(0,3.5);ctx.lineTo(-1,1);ctx.lineTo(-3.5,0);ctx.lineTo(-1,-1);ctx.closePath();ctx.fill()}
 ctx.restore();
}
function hazardColor(t){return t.kind==='spring'?'#a3efb0':t.kind==='lava'||t.kind==='fire'?'#ffad70':t.kind==='shadow'?'#dbafff':'#ff8f91'}
function drawGoldPile(x,y){
 ctx.save();ctx.translate(x,y);
 const coin=(cx,cy,rx,ry)=>{ctx.fillStyle='#6d4827';ctx.beginPath();ctx.ellipse(cx,cy+1.8,rx,ry+1,0,0,Math.PI*2);ctx.fill();
 const g=ctx.createLinearGradient(cx-rx,cy-ry,cx+rx,cy+ry);g.addColorStop(0,'#fff1af');g.addColorStop(.45,'#edbd5c');g.addColorStop(1,'#b77a2a');
 ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff1b3';ctx.lineWidth=.65;ctx.stroke();
 ctx.strokeStyle='#98702f';ctx.beginPath();ctx.ellipse(cx,cy,rx*.65,ry*.6,0,0,Math.PI*2);ctx.stroke()};
 coin(10,21,7,4);coin(19,22,7,4);coin(16,15,8,4.7);ctx.restore();
}
function mapObjectLabel(p){
 if(!p||!isVisible(p.x,p.y))return '';
 const at=a=>a&&a.x===p.x&&a.y===p.y;
 const item=s.items.find(at);if(item)return tr(lootVisual(item).key);
 const trap=s.traps.find(a=>at(a)&&!a.spent);if(trap)return tr(trap.kind==='spikes'?'trapSpikes':'trapFire');
 const t=s.regionTiles.find(a=>at(a)&&!a.spent);if(t)return tr(({frost:'frostHit',lava:'lavaHit',spring:'springHeal',shadow:'shadowHit'})[t.kind]||'region');
 const e=s.enemies.find(at);if(e)return tr(monsterName(e));
 if(at(s.merchant))return tr('shop');if(at(s.lab))return tr('alchemy');if(at(s.stairs))return tr('floor');
 return '';
}
function renderMapLegend(){
 const el=$('mapLegend');if(!el||el.dataset.lang===lang)return;
 const rows=[['◆','#ffda7d','gold'],['+','#a2f0b3','healthPotion'],['+','#a2f0b3','food'],['◆','#9ee1f4','ingredients'],['◆','#dbe8f1','ironKey'],['◆','#d5baff','gear'],['!','#ff8f91','trapSpikes'],['!','#ffad70','trapFire'],['!','#dbafff','poison'],['+','#a3efb0','springHeal']];
 el.replaceChildren(...rows.map(([symbol,color,key])=>{const span=document.createElement('span'),i=document.createElement('i');i.style.color=color;i.textContent=symbol;i.setAttribute('aria-hidden','true');span.append(i,document.createTextNode(tr(key)));return span}));el.dataset.lang=lang;
}

function drawWorld(){
 if(lastMap!==s.map)bakeTerrain();
 const renderTime=Date.now(),heroPos=actorPosition(s.hero,renderTime);
 camera=cameraFor(heroPos,zoomLevels[zoomIndex]);
 ctx.save();ctx.scale(camera.z,camera.z);ctx.translate(-camera.x,-camera.y);
 const frame=Math.floor(Date.now()/160),theme=regionSpec(s.depth);ctx.drawImage(terrain,0,0,W*T,H*T);
 for(let t of torches){
   if(!isVisible(Math.floor(t.x/T),Math.floor(t.y/T)))continue;
   let x=t.x,y=t.y,f=(frame+Math.floor(x/16))%3;
   const radius=46+Math.sin(renderTime/150+x)*3,flare=ctx.createRadialGradient(x,y-5,1,x,y-5,radius);flare.addColorStop(0,'rgba('+theme.glow+',.58)');flare.addColorStop(.28,'rgba('+theme.glow+',.27)');flare.addColorStop(.65,'rgba('+theme.glow+',.08)');flare.addColorStop(1,'rgba('+theme.glow+',0)');ctx.save();ctx.globalCompositeOperation='screen';ctx.fillStyle=flare;ctx.fillRect(x-radius,y-5-radius,radius*2,radius*2);ctx.restore();rect(x-3,y-1,6,9,'#302523');rect(x-2,y+3,4,7,'#b87938');rect(x-4,y+1,8,2,'#d9a451');
   poly([[x-5,y-2],[x-4,y-8],[x-1,y-10-f],[x+1,y-15+f],[x+3,y-9],[x+5,y-4],[x+3,y]],theme.accent);poly([[x-2,y-2],[x-2,y-7],[x+1,y-11],[x+3,y-5],[x+2,y-1]],'#fff0a0');rect(x,y-6,1.5,4,'#fff9e7');for(let i=0;i<3;i++){const dy=(renderTime/65+i*7)%20;rect(x+Math.sin(renderTime/400+i*2)*4,y-12-dy,1,1,'#ffdca0')}
 }
 drawAtmosphere(renderTime,heroPos,theme);
 drawScenery(renderTime);
 const st=s.stairs,X=st.x*T,Y=st.y*T;
 if(isSeen(st.x,st.y)){
 rect(X+3,Y+3,26,26,'#473c30');rect(X+4,Y+4,24,24,'#d3b779');rect(X+7,Y+7,18,18,'#192a37');
 for(let i=0;i<5;i++){rect(X+7,Y+8+i*3,18,2,['#a8956f','#958566','#7b715d','#615d50','#4d504b'][i]);rect(X+7,Y+10+i*3,18,1,'#26343c')}
 rect(X+4,Y+4,3,24,'#f5d28a');rect(X+25,Y+4,3,24,'#b18c51');if(bossAlive()){rect(X+5,Y+12,22,7,'#6c313c');rect(X+12,Y+9,8,13,'#d6a35b');rect(X+15,Y+13,2,5,'#382735')}}
 for(const t of s.regionTiles){
   if(!isSeen(t.x,t.y))continue;const x=t.x*T,y=t.y*T;
   if(t.spent){rect(x+11,y+13,10,6,theme.dark);continue}
   const live=isVisible(t.x,t.y);
   if(live)tileAura(x,y,hazardColor(t),t.kind==='spring'?'heal':'danger',renderTime);
   if(t.kind==='frost'){for(let i=0;i<3;i++){poly([[x+5+i*7,y+24],[x+9+i*7,y+8],[x+12+i*7,y+24]],i%2?'#c6f4ff':'#75d4f2');poly([[x+9+i*7,y+8],[x+9+i*7,y+24],[x+12+i*7,y+24]],'#e2faff')}if(live)rect(x+5+frame%5*4,y+5+frame%3*3,1,1,'#fff')}
   else if(t.kind==='lava'){rect(x+4,y+8,24,16,'#572b30');rect(x+7,y+11,18,10,'#c45136');rect(x+8,y+12+(live?frame%3:0),15,3,'#ffba56');rect(x+16,y+16,8,4,'#ff8445');if(live){for(let i=0;i<3;i++){const p=(renderTime/100+i*6)%18;rect(x+9+i*6,y+18-p,1,1,'#ffdf8f')}}}
   else if(t.kind==='spring'){rect(x+5,y+8,22,17,'#365949');rect(x+7,y+10,18,13,'#72bb85');rect(x+10,y+13,12,6,'#b8f4a8');if(live){const p=(renderTime/600)%1;ctx.save();ctx.globalAlpha=1-p;ctx.strokeStyle='#eaffcb';ctx.beginPath();ctx.ellipse(x+16,y+16,2+9*p,1+5*p,0,0,Math.PI*2);ctx.stroke();ctx.restore();rect(x+13+frame%5,y+12,2,2,'#eaffcb')}}
   else{rect(x+5,y+5,22,22,'#49335e');rect(x+8,y+15,16,2,'#bc8af5');rect(x+15,y+8,2,16,'#bc8af5');ctx.strokeStyle=theme.accent;ctx.strokeRect(x+10,y+10,12,12);if(live){ctx.save();ctx.globalAlpha=.5;ctx.strokeStyle='#d9b6ff';ctx.beginPath();ctx.arc(x+16,y+16,10,renderTime/450,renderTime/450+Math.PI*1.4);ctx.stroke();ctx.restore()}}
   if(live)tileBadge(x,y,hazardColor(t),t.kind==='spring'?'+':'!');
 }
 if(s.secret){
  const q=s.secret,d=q.door,x=d.x*T,y=d.y*T;
  if(!q.open&&isVisible(d.x,d.y)){
   const g=ctx.createRadialGradient(x+16,y+16,1,x+16,y+16,18);g.addColorStop(0,'rgba(255,203,87,.30)');g.addColorStop(1,'rgba(255,203,87,0)');ctx.fillStyle=g;ctx.fillRect(x,y,32,32);
   ctx.strokeStyle=frame%3===0?'#ffe8a6':'#bba267';ctx.strokeRect(x+11,y+11,10,10);rect(x+15,y+8,2,16,'#eac77b');rect(x+8,y+15,16,2,'#eac77b');rect(x+15,y+15,2,2,'#fff3c9');
  }
  if(q.open&&isSeen(q.treasure.x,q.treasure.y)){
   const xx=q.treasure.x*T,yy=q.treasure.y*T;shadow(xx,yy);rect(xx+3,yy+10,26,17,'#392a28');rect(xx+5,yy+12,22,13,'#976238');rect(xx+6,yy+8,20,7,q.looted?'#624830':'#dca64a');rect(xx+7,yy+10,3,15,'#ffe0a0');rect(xx+22,yy+10,3,15,'#ffe0a0');if(!q.looted){rect(xx+13,yy+14,6,6,'#ffda75');rect(xx+15,yy+15,2,3,'#8de9ff');if(isVisible(q.treasure.x,q.treasure.y))rect(xx+15,yy+5-frame%3,2,2,'#fff4bd')}
  }
 }
 // Doors and chests stay on remembered terrain; traps are visible only when nearby.
 for(const d of s.doors){
   if(!isSeen(d.x,d.y))continue;const x=d.x*T,y=d.y*T;
   if(d.open){rect(x+3,y+2,4,28,'#735033');rect(x+25,y+2,4,28,'#735033');rect(x+3,y+2,26,3,'#c79854');continue}
   rect(x+3,y+2,26,28,'#30241f');rect(x+5,y+4,22,24,'#945d35');
   for(let i=0;i<4;i++){rect(x+6+i*5,y+5,4,22,'#bd8449');rect(x+10+i*5,y+5,1,22,'#68422c')}
   rect(x+4,y+8,24,3,'#657580');rect(x+4,y+22,24,3,'#657580');
   rect(x+13,y+12,7,8,'#e7bb59');rect(x+15,y+14,3,4,'#372b29');
 }
 for(const a of s.chests){
   if(!isSeen(a.x,a.y))continue;const x=a.x*T,y=a.y*T;shadow(x,y);
   rect(x+4,y+12,24,15,'#392820');rect(x+6,y+15,20,10,'#9d5d32');rect(x+6,y+20,20,1,'#613f29');rect(x+8,y+22,5,1,'#d39a56');rect(x+18,y+23,5,1,'#d39a56');rect(x+5,y+24,22,2,'#543a28');
   if(a.open){rect(x+5,y+8,22,6,'#72502e');rect(x+7,y+13,18,5,'#211a19')}
   else{const shine=ctx.createRadialGradient(x+16,y+14,2,x+16,y+14,23);shine.addColorStop(0,'#ffc96a55');shine.addColorStop(1,'#ffc96a00');ctx.fillStyle=shine;ctx.fillRect(x-7,y-9,46,46);rect(x+5,y+8,22,10,'#b77b42');rect(x+8,y+6,16,3,'#dda65a');rect(x+9,y+7,14,1,'#ffe2a0');rect(x+5,y+11,22,1,'#e8b36d');rect(x+6,y+16,20,1,'#6a442c');rect(x+14,y+15,5,6,'#ffe18b')}
   rect(x+7,y+10,3,15,'#d9ae66');rect(x+22,y+10,3,15,'#d9ae66');rect(x+7,y+10,1,14,'#ffe3a0');rect(x+22,y+10,1,14,'#ffe3a0');if(!a.open){rect(x+11,y+9,10,1,'#f9d58c');rect(x+15,y+16,3,3,'#54b9dc');rect(x+16,y+16,1,1,'#d5f8ff');if(isVisible(a.x,a.y)&&frame%4===0)rect(x+16,y+4,2,2,'#fff0af')}
 }
 for(const t of s.traps){
   if(!isVisible(t.x,t.y))continue;const x=t.x*T,y=t.y*T;
   if(!t.spent)tileAura(x,y,hazardColor(t),'danger',renderTime);
   rect(x+5,y+5,22,22,t.spent?'#4c5054':'#6d3940');rect(x+7,y+7,18,18,'#303944');
   if(!t.spent&&t.kind==='spikes')for(let i=0;i<3;i++){poly([[x+7+i*6,y+24],[x+10+i*6,y+9],[x+13+i*6,y+24]],'#9f414e');poly([[x+8+i*6,y+23],[x+10+i*6,y+10],[x+11+i*6,y+23]],'#ffb2a1');rect(x+8+i*6,y+23,5,1,'#ef7c7a')}
   else if(!t.spent){rect(x+12,y+9,8,14,'#ed683d');rect(x+10,y+15,12,8,'#ff9d48');rect(x+14,y+13+frame%3,4,9,'#fff1a1')}
   else{rect(x+9,y+15,14,2,'#666f72');rect(x+15,y+9,2,14,'#666f72')}
   if(!t.spent)tileBadge(x,y,hazardColor(t),'!');
 }
 for(let a of s.items){
   if(!isVisible(a.x,a.y))continue;
   const x=a.x*T,y=a.y*T;shadow(x,y);
   const visual=lootVisual(a);tileAura(x,y,visual.color,'loot',renderTime);
   if(a.kind==='coin'){drawGoldPile(x,y);tileBadge(x,y,visual.color,visual.sign);continue}
   const art=groundIcon(visual.id);
   if(art&&art.complete&&art.naturalWidth){ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(art,x+2,y+3,28,28);ctx.restore();tileBadge(x,y,visual.color,visual.sign);continue}
   // Existing pixel sprites remain a safe fallback if the vector has not loaded.
   if(a.kind==='coin'){
     rect(x+8,y+11,16,15,'#66411e');rect(x+6,y+14,20,9,'#66411e');rect(x+9,y+10,14,15,'#f5c34f');rect(x+7,y+14,18,8,'#d88f2d');rect(x+10,y+12,12,10,'#ffe18b');rect(x+13,y+13,6,8,'#e4a83c');rect(x+15,y+14,2,6,'#fff6b4');
     if(frame%4===0){rect(x+23,y+7,2,6,'#fff5b9');rect(x+21,y+9,6,2,'#fff5b9')}
   }else if(a.kind==='key'){
     rect(x+6,y+7,10,10,'#714d2a');rect(x+7,y+6,9,10,'#f2c75d');rect(x+10,y+9,4,4,'#594333');
     rect(x+14,y+13,13,4,'#d9aa49');rect(x+20,y+16,3,5,'#ffe18b');rect(x+25,y+16,3,4,'#e9b957');
   }else if(a.kind==='material'){
     if(a.materialId==='herb'){rect(x+15,y+12,2,15,'#55783e');poly([[16+x,19+y],[7+x,12+y],[5+x,7+y],[13+x,10+y]],'#6ac67b');poly([[16+x,15+y],[23+x,6+y],[28+x,8+y],[23+x,14+y]],'#a1e886');rect(x+14,y+8,4,5,'#f7d56e')}
     else if(a.materialId==='crystal'){poly([[x+16,y+4],[x+25,y+14],[x+21,y+26],[x+11,y+26],[x+7,y+14]],'#7096d5');poly([[x+16,y+4],[x+16,y+24],[x+7,y+14]],'#c7e8ff');rect(x+17,y+10,3,8,'#e9f9ff')}
     else if(a.materialId==='essence'){rect(x+9,y+10,14,16,'#463351');rect(x+11,y+12,10,12,'#af82d8');rect(x+13,y+5,6,6,'#d5b385');rect(x+14,y+15,4,7,'#f4dcff');}
     else{poly([[x+5,y+20],[x+9,y+10],[x+19,y+7],[x+28,y+16],[x+25,y+26],[x+9,y+27]],'#796b56');rect(x+11,y+12,5,4,'#edc86c');rect(x+20,y+18,5,5,'#ffdf79')}
   }else if(a.kind==='gear'){
     const rr=raritySpec(a.rarity);if(a.rarity>0){ctx.save();ctx.strokeStyle=rr.color;ctx.globalAlpha=.85;ctx.strokeRect(x+3,y+3,26,26);const g=ctx.createRadialGradient(x+16,y+16,2,x+16,y+16,16);g.addColorStop(0,rr.color+'55');g.addColorStop(1,rr.color+'00');ctx.fillStyle=g;ctx.fillRect(x,y,32,32);ctx.restore()}
     ctx.save();ctx.translate(x+16,y+18);
     if(armorIds().includes(a.gearId)){const col=armorSpec(a.gearId).color;poly([[-10,-10],[-4,-12],[0,-8],[4,-12],[10,-10],[13,-3],[7,0],[6,10],[-6,10],[-7,0],[-13,-3]],'#263441');poly([[-9,-9],[-4,-10],[0,-6],[4,-10],[9,-9],[10,-4],[5,-1],[5,8],[-5,8],[-5,-1],[-10,-4]],col);rect(-3,0,6,2,'#f1db9d')}
     else{ctx.rotate(-Math.PI/4);ctx.translate(-6,0);drawWeapon(a.gearId)}
     ctx.restore();
   }else if(magicTypes().includes(a.kind)){
     const m=magicSpec(a.kind);
     if(a.kind.endsWith('Scroll')){
       rect(x+5,y+9,22,15,'#523f2c');rect(x+7,y+8,18,15,'#f4db9a');rect(x+5,y+7,4,18,'#b08d50');rect(x+23,y+7,4,18,'#b08d50');rect(x+11,y+12,10,2,m.color);rect(x+15,y+9,2,9,m.color);
     }else{
       rect(x+12,y+5,8,5,'#c4a47a');rect(x+13,y+10,6,5,'#b2c5cc');rect(x+8,y+14,16,13,'#273848');rect(x+10,y+15,12,10,m.color);rect(x+11,y+16,3,6,'#f3fff1');
     }
   }else if(a.kind==='food'){
     rect(x+5,y+13,22,13,'#57371e');rect(x+7,y+10,18,14,'#b97532');rect(x+10,y+8,12,3,'#dfa951');rect(x+8,y+12,16,10,'#f1c879');rect(x+10,y+12,3,4,'#a56832');rect(x+17,y+11,3,4,'#a56832');rect(x+9,y+22,14,2,'#a9692b');
   }else{
     rect(x+11,y+5,10,5,'#936442');rect(x+12,y+4,8,2,'#d5a76a');rect(x+12,y+10,8,4,'#9ab4c1');
     rect(x+8,y+14,16,12,'#452d4e');rect(x+10,y+13,12,14,'#e65b78');rect(x+9,y+16,14,8,'#af3659');rect(x+12,y+15,3,7,'#ffb3bd');rect(x+12,y+25,9,1,'#fc8d9b');
   }
   tileBadge(x,y,visual.color,visual.sign);
 }
 if(s.merchant&&isVisible(s.merchant.x,s.merchant.y)){
   const x=s.merchant.x*T,y=s.merchant.y*T;
   shadow(x,y);rect(x+5,y+20,22,9,'#61422d');rect(x+6,y+19,20,3,'#d5a855');
   rect(x+10,y+5,12,12,'#382f34');rect(x+12,y+8,8,8,'#d9a078');rect(x+8,y+3,16,5,'#8654a7');rect(x+5,y+7,22,3,'#bb84cf');
   rect(x+9,y+16,14,8,'#71428f');rect(x+13,y+18,6,3,'#e5bf67');rect(x+24,y+14,4,4,'#ffdd79');
 }
 if(s.lab&&isSeen(s.lab.x,s.lab.y)){
   const x=s.lab.x*T,y=s.lab.y*T;shadow(x,y);
   rect(x+3,y+18,26,5,'#8a633c');rect(x+6,y+23,4,7,'#61462d');rect(x+22,y+23,4,7,'#61462d');
   rect(x+5,y+17,22,2,'#e8b66b');rect(x+7,y+9,12,9,'#294957');rect(x+9,y+8,8,3,'#6ab3b8');rect(x+9,y+12,8,5,'#5fcda6');
   rect(x+22,y+10,4,8,'#9c7bc4');rect(x+23,y+7,2,4,'#c6b5e8');
   if(isVisible(s.lab.x,s.lab.y)){rect(x+12,y+5-frame%3,2,2,'#8bf0bf');rect(x+16,y+2-frame%2,2,2,'#d4ffb3')}
 }
 // Show the selected destination and remaining route.
 if(walkTarget){
   for(const p of walkPath){if(!isSeen(p.x,p.y))continue;rect(p.x*T+14,p.y*T+14,4,4,'#ffed97aa')}
   const tx=walkTarget.x*T,ty=walkTarget.y*T;
   ctx.strokeStyle='#ffe079';ctx.lineWidth=2;ctx.strokeRect(tx+3,ty+3,T-6,T-6);ctx.lineWidth=1;
   rect(tx+13,ty+15,6,2,'#fff2ac');rect(tx+15,ty+13,2,6,'#fff2ac');
 }
 for(const e of s.enemies)if(e.boss&&e.charge){
   for(const q of e.charge){if(!isVisible(q.x,q.y))continue;rect(q.x*T+1,q.y*T+1,30,30,frame%2?'#e53b4666':'#ff553a99');ctx.strokeStyle='#ffb66b';ctx.strokeRect(q.x*T+2,q.y*T+2,28,28)}
 }
 if(s.wildWolf&&isVisible(s.wildWolf.x,s.wildWolf.y))wolfArt(s.wildWolf,frame,false);
 const wolf=livingWolf();if(wolf&&isVisible(wolf.x,wolf.y))wolfArt(wolf,frame,true);
 for(let e of s.enemies)if(isVisible(e.x,e.y))monsterArt(e,frame);
 // Gentle radial illumination, confined to currently visible tiles before fog.
 const lamp=ctx.createRadialGradient(heroPos.x*T+16,heroPos.y*T+16,8,heroPos.x*T+16,heroPos.y*T+16,5*T);lamp.addColorStop(0,'rgba(142,213,255,.14)');lamp.addColorStop(.65,'rgba(142,213,255,.025)');lamp.addColorStop(1,'rgba(142,213,255,0)');ctx.save();ctx.fillStyle=lamp;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(isVisible(x,y))ctx.fillRect(x*T,y*T,T,T);ctx.restore();
 // Unexplored tiles are opaque; explored but out-of-sight tiles retain only terrain.
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   if(!isSeen(x,y))rect(x*T,y*T,T,T,'#080e18');
   else if(!isVisible(x,y))rect(x*T,y*T,T,T,'rgba(9,16,25,.60)');
 }
 drawFrostTrail(renderTime);
 const h=s.hero,hx=heroPos.x*T,hy=heroPos.y*T;
 const now=Date.now(),a=attackFx,active=attackBusy(),p=active?(now-a.start)/a.ms:0;
 const lunge=active?Math.sin(Math.PI*Math.max(0,p))*6:0;
 const j=heroHit&&now-heroHit<160?Math.sin((now-heroHit)/15)*2:0;
 knightArt(hx+(active?(a.to.x-a.from.x)*lunge:0)+j,hy+(active?(a.to.y-a.from.y)*lunge:0),s.turn);
 // Hero health bar at his feet, with black outline for readability.
 rect(hx+2,hy+29,28,3,'#17202b');rect(hx+3,hy+30,26,1,'#802e3b');rect(hx+3,hy+30,Math.round(26*Math.max(0,h.hp)/h.max),1,h.hp/h.max>.35?'#79e692':'#ff7775');
 drawBattle(now);drawMagic(now);drawFoeEffects(now);ctx.restore();drawMini();
 if(h.hp<=0){rect(0,0,W*T,H*T,'#080b10b8');ctx.fillStyle='#f4c36b';ctx.font='bold 40px monospace';ctx.textAlign='center';ctx.fillText('GAME OVER',W*T/2,H*T/2);ctx.textAlign='start'}
}
let invMode=null;
// Self-contained vector pixel-style illustrations; no external requests or fonts.
function itemArt(id,fallback='◆'){
 const shapes={
 sword:'<path d="M18 38L48 8 56 5 53 15 25 44Z" fill="#91c6e1" stroke="#26394d" stroke-width="2"/><path d="M21 39L51 9 46 19 26 40Z" fill="#e7f9ff"/><path d="M13 30L34 51 30 55 9 34Z" fill="#d7aa52"/><path d="M17 39L6 50 6 57 13 58 25 45Z" fill="#775139"/><path d="M5 52L12 59 5 63 1 58Z" fill="#e6bf73"/>',
 dagger:'<path d="M22 39L43 12 55 5 51 19 29 45Z" fill="#b6d8eb" stroke="#243b51" stroke-width="2"/><path d="M25 39L50 10 46 21 29 40Z" fill="#f4fdff"/><path d="M15 34L37 51 33 54 11 38Z" fill="#d8b371"/><path d="M21 42L8 57 14 61 28 47Z" fill="#7c5a42"/>',
 axe:'<path d="M12 58L45 12 51 16 18 62Z" fill="#a87c4c"/><path d="M29 11L42 5 57 8 61 21 52 34 38 28 43 19 30 18Z" fill="#adc9dd" stroke="#354a5c" stroke-width="2"/><path d="M42 5L57 8 61 21 52 34 48 30 55 20 52 12Z" fill="#e5f8ff"/><path d="M36 19L45 13 49 17 40 25Z" fill="#dbb36b"/>',
 spear:'<path d="M6 59L44 17 48 21 10 63Z" fill="#ad8251"/><path d="M37 20L49 3 60 2 57 15 45 29Z" fill="#82b9d8" stroke="#26394d" stroke-width="2"/><path d="M43 21L57 5 52 15 45 25Z" fill="#e4faff"/><path d="M35 24L43 32 47 27 39 19Z" fill="#dcb866"/>',
 mace:'<path d="M7 55L39 21 45 26 13 61Z" fill="#a77948"/><path d="M32 10L44 4 57 9 60 22 50 34 37 31 29 21Z" fill="#859db5" stroke="#25394c" stroke-width="2"/><path d="M36 12L44 8 49 13 46 27 39 25Z" fill="#d3e9f5"/><path d="M48 7L55 10 57 22 51 30 48 25Z" fill="#546c83"/><path d="M27 25L36 35 42 30 32 20Z" fill="#dbb76d"/>',
 staff:'<path d="M9 59L39 21 44 24 14 63Z" fill="#a77b4e"/><path d="M34 24L37 10 48 3 58 13 53 27 43 34Z" fill="#7162b5" stroke="#25334e" stroke-width="2"/><path d="M39 15L48 6 54 14 48 27 43 29Z" fill="#b6c4ff"/><path d="M48 6L48 21 39 15Z" fill="#f0f4ff"/><path d="M30 29L39 36 45 29 36 23Z" fill="#d7b36a"/>',
 bow:'<path d="M11 6Q57 13 57 36Q57 50 13 59L18 51Q46 43 46 33Q45 19 17 14Z" fill="#ba8c50" stroke="#513b30" stroke-width="2"/><path d="M13 8Q55 16 52 36Q49 47 15 56" fill="none" stroke="#f1ce83" stroke-width="2"/><path d="M12 8L12 57" stroke="#e9edf3" stroke-width="1.5"/><path d="M5 33H50" stroke="#c3a474" stroke-width="2"/><path d="M45 29L56 33 45 37Z" fill="#bde7ff"/>',
 shield:'<path d="M9 11L32 4 55 11 53 40 32 59 11 40Z" fill="#d3aa61" stroke="#26394d" stroke-width="2"/><path d="M14 15L32 9 50 15 48 37 32 52 16 37Z" fill="#28537d"/><path d="M32 17V43M19 30H45M23 21L41 39M41 21L23 39" stroke="#f4ce7c" stroke-width="2"/><circle cx="32" cy="30" r="6" fill="#ffe6a3"/>',
 helmet:'<path d="M16 47L10 30 14 13 30 5 47 12 54 29 48 49 32 58Z" fill="#7e9db7" stroke="#26394d" stroke-width="2"/><path d="M17 14L30 8 39 12 27 17 18 30Z" fill="#e1f2fa"/><path d="M14 27L30 20 45 26 52 34 36 38 20 35Z" fill="#c8a15c"/><path d="M19 29L30 26 44 30 39 35 25 34Z" fill="#192c40"/><path d="M30 36V49" stroke="#d1e7f3" stroke-width="3"/>',
 cape:'<path d="M17 8L46 8 55 53 36 60 9 54Z" fill="#672e48" stroke="#202b40" stroke-width="2"/><path d="M18 12L29 11 23 52 13 51Z" fill="#c75c54"/><path d="M41 12L47 13 51 51 39 56Z" fill="#8e3949"/><path d="M11 52L36 57 53 51" fill="none" stroke="#e3bb73" stroke-width="3"/><circle cx="32" cy="12" r="5" fill="#e6c47d"/>',
 boots:'<path d="M12 9H28V40L34 49V57H5V49L12 38Z M39 9H54V38L61 48V57H35V49L39 39Z" fill="#73523c" stroke="#25374b" stroke-width="2"/><path d="M12 11H28V19H12Z M39 11H54V19H39Z" fill="#d4ae69"/><path d="M7 52H32M37 52H59" stroke="#b48f66" stroke-width="3"/>',
 ration:'<path d="M7 25Q6 10 32 8Q55 8 59 30L55 47Q44 58 16 52L7 39Z" fill="#9d6135" stroke="#3b302c" stroke-width="2"/><path d="M12 27Q12 14 32 12Q49 14 54 29L50 38 15 41Z" fill="#dfad66"/><path d="M22 18L17 29M34 17L29 28M46 20L41 30" stroke="#f6d795" stroke-width="4"/>',
 ironKey:'<path d="M39 26L14 51 7 44 3 48 12 57 16 53 21 58 27 52 22 47 45 32Z" fill="#b9c6cd" stroke="#394757" stroke-width="2"/><circle cx="46" cy="19" r="14" fill="#d5b16a" stroke="#5d4a37" stroke-width="3"/><circle cx="46" cy="19" r="6" fill="#182b3c"/><path d="M35 16L40 9 48 8" fill="none" stroke="#fff0bb" stroke-width="2"/>',
 herb:'<path d="M31 56L34 16" stroke="#82aa62" stroke-width="3"/><path d="M33 34Q4 35 7 12Q28 13 33 34M34 25Q35 4 57 6Q56 25 34 25M32 46Q8 49 8 31Q25 29 32 46M34 42Q40 22 58 31Q54 45 34 42" fill="#70b778" stroke="#355c45" stroke-width="2"/><path d="M12 17L30 31M39 22L52 10" stroke="#c6ef9b" stroke-width="2"/>',
 crystal:'<path d="M14 20L32 3 49 19 55 39 32 60 9 39Z" fill="#61aace" stroke="#244863" stroke-width="2"/><path d="M32 3L32 39 14 20Z" fill="#ddfaff"/><path d="M32 3L49 19 32 39Z" fill="#9bd9ee"/><path d="M32 39L55 39 32 60Z" fill="#316b9b"/><path d="M9 39L32 39 32 60Z" fill="#83c5df"/>',
 ore:'<path d="M6 40L15 15 32 9 54 18 59 41 43 56 18 54Z" fill="#5b6878" stroke="#273747" stroke-width="2"/><path d="M15 15L32 9 46 18 33 26 14 29Z" fill="#94a1aa"/><path d="M16 33L24 24 34 32 28 43Z M40 18L51 25 43 37 36 27Z M34 48L44 37 50 45 43 52Z" fill="#e8bd64"/><path d="M20 31L25 27 29 32M43 23L47 26" stroke="#fff0ae" stroke-width="2"/>',
 artifactBlade:'<circle cx="32" cy="32" r="23" fill="#73592e" stroke="#e9c77f" stroke-width="3"/><path d="M32 7V57M7 32H57M14 14L50 50M50 14L14 50" stroke="#f4d78f" stroke-width="3"/><circle cx="32" cy="32" r="13" fill="#ffd36b" stroke="#fff0ba" stroke-width="2"/>',
 artifactShield:'<path d="M32 57L8 35Q0 12 18 9Q29 7 32 19Q36 7 47 9Q65 12 56 35Z" fill="#89cde8" stroke="#d6b66e" stroke-width="3"/><path d="M32 48L17 32Q11 17 21 16L32 29 43 16Q53 17 47 32Z" fill="#d8f7ff"/>',
 artifactLife:'<path d="M32 4Q20 24 12 35Q4 57 32 61Q60 57 52 35Z" fill="#79c7ec" stroke="#e4c57c" stroke-width="2"/><path d="M30 14L18 36Q12 49 25 54L32 39Z" fill="#e1faff"/><path d="M35 20L46 38 39 53 32 39Z" fill="#358bbb"/>'
 };
 let art=shapes[id];
 if(['leather','chain','plate'].includes(id)){
 const col={leather:'#ac7951',chain:'#9ab5cb',plate:'#d4b16d'}[id];
 art='<path d="M8 15L22 5 32 11 42 5 56 15 60 31 48 36 46 58 18 58 16 36 4 31Z" fill="'+col+'" stroke="#25394c" stroke-width="2"/><path d="M22 8L32 15 42 8 46 23 41 49 23 49 18 23Z" fill="#243e58"/><path d="M19 18L32 23 45 18 41 34 32 39 23 34Z" fill="'+col+'"/><path d="M9 16L20 11 23 21 14 28 7 25Z M44 11L55 16 57 25 50 28 41 21Z" fill="'+col+'" stroke="#e6d6aa"/><path d="M22 50H42V55H22Z" fill="#c7a371"/>';
 if(id==='chain')for(let y=27;y<46;y+=5)for(let x=24;x<43;x+=6)art+='<circle cx="'+x+'" cy="'+y+'" r="2.4" fill="none" stroke="#e3edf6" stroke-width=".8"/>';
 }
 if(['healthPotion','potion','might','antidote','venom','essence'].includes(id)){
 const co={healthPotion:'#dc6478',potion:'#dc6478',might:'#f0ad4f',antidote:'#62cde6',venom:'#72ca70',essence:'#bd94ef'}[id];
 art='<path d="M24 6H40V20L51 31Q61 53 47 59H17Q3 53 13 31L24 20Z" fill="#496e8c" stroke="#20364b" stroke-width="2"/><path d="M14 34Q32 28 50 34L53 45Q55 55 45 56H19Q9 55 11 45Z" fill="'+co+'"/><path d="M20 29L17 38V47" fill="none" stroke="#e9f8ff" stroke-width="3"/><path d="M22 5H42V14H22Z" fill="#c9a673" stroke="#5f4937" stroke-width="2"/><path d="M27 8H38" stroke="#f4d7a4"/><circle cx="40" cy="42" r="3" fill="#f4fdff" opacity=".6"/>';
 }
 if(['sunScroll','wardScroll'].includes(id))art='<path d="M14 8H50L44 49 52 56H16L9 48Z" fill="#d5b87a" stroke="#6b543a" stroke-width="2"/><path d="M16 12H44L39 45H13Z" fill="#f2dda7"/><path d="M13 8H52V15H13Z M10 49H51V56H10Z" fill="#b48c55"/><circle cx="31" cy="29" r="9" fill="none" stroke="'+(id==='sunScroll'?'#bd8a3f':'#5b8fc8')+'" stroke-width="2"/><path d="M31 17V41M19 29H43" stroke="'+(id==='sunScroll'?'#bd8a3f':'#5b8fc8')+'" stroke-width="2"/>';
 if(!art)return '<span class="item-fallback">'+fallback+'</span>';
 return '<svg class="item-art" viewBox="0 0 64 64" aria-hidden="true" shape-rendering="geometricPrecision"><ellipse cx="32" cy="58" rx="23" ry="4" fill="#050b14" opacity=".65"/>'+art+'</svg>';
}
function classPortrait(id){
 const spec=classSpec(id),base='<path d="M7 92L12 67 29 51 63 51 80 67 85 92Z" fill="#1b2c40" stroke="'+spec.color+'" stroke-width="2"/>';
 const face='<path d="M29 27L46 18 64 29 60 48 46 60 32 48Z" fill="#c89669" stroke="#302d3d" stroke-width="2"/><path d="M33 31L44 26 58 31 54 47 46 53 36 45Z" fill="#e6bd91"/><path d="M35 36H42M50 36H57" stroke="#243044" stroke-width="3"/><path d="M43 47H51" stroke="#8d5e49" stroke-width="2"/>';
 let art;
 if(id==='knight')art='<path d="M13 90L21 57 36 52 56 52 73 57 81 90Z" fill="#a43d43"/>'+base+face+'<path d="M22 34L22 20 32 9 47 4 63 11 71 25 68 39 57 31 46 33 33 29Z" fill="#9bb6ce" stroke="#25364c" stroke-width="2"/><path d="M24 22L34 11 46 7 38 18 29 31Z" fill="#e2f0f6"/><path d="M23 30L36 23 46 28 58 22 69 31 57 36 46 32 33 35Z" fill="#e6bd71"/><path d="M33 11L20 4 9 13 7 26 13 28 18 16 30 14Z" fill="#d75b4e"/><path d="M12 66L28 56 38 67 31 80 12 77Z M54 66L64 56 80 66 80 77 61 80Z" fill="#d8ae60"/><path d="M30 64L46 70 62 64 58 88H34Z" fill="#31658c"/><circle cx="46" cy="78" r="7" fill="#f6d887"/><path d="M46 66V90M34 78H58" stroke="#f6d887" stroke-width="2"/>';
 else if(id==='queen')art=base+'<path d="M14 58L18 21 31 10 58 10 73 24 78 69 63 65 59 41 33 41 28 66Z" fill="#3b2e40"/>'+face+'<path d="M23 30L18 7 33 17 46 2 59 17 74 7 69 30 46 36Z" fill="#538db9" stroke="#daf8ff" stroke-width="2"/><path d="M26 27L23 13 34 22 46 7 58 22 69 13 66 27 46 32Z" fill="#c5f0ff"/><path d="M40 24L46 15 52 24 46 30Z" fill="#49bbed"/><path d="M14 71L28 54 42 64 46 73 50 64 64 54 78 71 83 92H9Z" fill="#86bbd5"/><path d="M14 71L28 54 36 59 26 77Z M56 59L64 54 78 71 66 77Z" fill="#eefaff"/><path d="M36 64L46 57 56 64 46 77Z" fill="#c3f2ff" stroke="#438fb9"/><path d="M46 77V90M39 84H53" stroke="#e3f8ff" stroke-width="2"/>';
 else if(id==='wizard')art=base+face+'<path d="M30 45L46 52 61 45 55 62 46 67 34 61Z" fill="#d5e1ed"/><path d="M9 29L29 21 38 7 47 1 55 18 65 24 83 30 70 36H22Z" fill="#674c98" stroke="#2b2445" stroke-width="2"/><path d="M30 22L45 5 45 24Z" fill="#ba9ae6"/><path d="M21 26H70V31H21Z" fill="#d6b471"/><path d="M14 69L30 56 45 66 60 56 78 70 82 92H10Z" fill="#60468e"/><path d="M46 66V91M21 72L29 89M71 72L63 89" stroke="#d1b478" stroke-width="3"/><path d="M40 67L46 60 52 67 46 75Z" fill="#dcbdff"/>';
 else if(id==='archer')art=base+'<path d="M20 42L18 25 27 12 45 5 64 13 74 30 66 51 53 58 32 56Z" fill="#507e53" stroke="#253e3b" stroke-width="2"/>'+face+'<path d="M22 29L27 15 45 9 62 16 69 30 58 22 46 17 32 24Z" fill="#83ad72"/><path d="M26 18L10 3 15 23 25 29Z" fill="#e6d29a"/><path d="M15 68L30 55 45 62 61 56 78 68 82 92H10Z" fill="#77985c"/><path d="M26 59L33 56 65 90 56 92Z" fill="#b38a55"/><path d="M17 67L24 62 28 78 19 85Z" fill="#b8905b"/>';
 else art=base+'<path d="M19 43L18 26 28 12 46 5 64 13 75 31 68 51 53 60 32 56Z" fill="#3d617c" stroke="#1c2c42" stroke-width="2"/><path d="M24 29L32 17 46 12 61 19 68 30 55 25 46 21 33 25Z" fill="#729bb4"/><path d="M29 31L46 26 63 32 59 45 33 45Z" fill="#15283d"/><path d="M33 35H43M50 35H60" stroke="#b6f3ff" stroke-width="3"/><path d="M27 43L46 47 65 42 61 55 46 61 31 54Z" fill="#327f9e"/><path d="M18 68L32 56 46 65 61 56 76 68 80 92H12Z" fill="#344c66"/><path d="M26 61L61 88 53 92 21 66Z" fill="#8aa5b9"/><path d="M32 57L13 68 4 65 19 57Z" fill="#6dc3de"/>';
 return '<svg class="hero-portrait" viewBox="0 0 92 94" aria-hidden="true"><rect x="2" y="2" width="88" height="90" rx="7" fill="#101e30" stroke="'+spec.color+'"/><circle cx="46" cy="39" r="30" fill="'+spec.color+'" opacity=".12"/>'+art+'</svg>';
}
function setSettings(open){$('settingsPanel').hidden=!open;$('settingsBtn').setAttribute('aria-expanded',String(open));if(open){stopWalking();invMode=null;renderInventory()}}
$('settingsBtn').onclick=()=>setSettings($('settingsPanel').hidden);$('settingsClose').onclick=()=>setSettings(false);
function setMenuCount(id,value,ready=false){
 const el=$(id),n=Math.max(0,Math.floor(Number(value)||0));el.hidden=!ready&&n===0;el.textContent=ready?'✓':n>99?'99+':n?String(n):'';el.classList.toggle('count-ready',ready);el.setAttribute('aria-label',ready?tr('ready'):String(n));
}
function renderInventory(){
 const h=s.hero;
 $('journalLabel').textContent=tr('journal');setMenuCount('journalCount',questSpecs().filter(q=>q[2]>=q[3]&&!h.story.claimed.includes(q[0])).length);$('journalBtn').setAttribute('aria-expanded',String(invMode==='journal'));
 $('gloryLabel').textContent=tr('glory');setMenuCount('gloryCount',medalSpecs().filter(([id])=>glory.medals[id]).length);$('gloryBtn').setAttribute('aria-expanded',String(invMode==='glory'));
 $('talentLabel').textContent=tr('talents');setMenuCount('talentCount',talentPoints());$('talentBtn').setAttribute('aria-expanded',String(invMode==='talents'));
 $('skillIcon').textContent=classSpec(h.classId).icon;$('skillLabel').textContent=tr(h.classId+'Skill');setMenuCount('skillCount',h.cooldown,h.cooldown===0&&h.hp>0);$('skillBtn').disabled=h.cooldown>0||h.hp<=0;$('skillBtn').title=tr(h.classId+'Desc');
 $('bagLabel').textContent=tr('bag');$('gearLabel').textContent=tr('gear');$('healLabel').textContent=tr('pot');
 setMenuCount('bagCount',h.pot+h.food+h.keys+magicTypes().reduce((n,k)=>n+h.magic[k],0)+materialIds().reduce((n,k)=>n+h.materials[k],0));setMenuCount('potCount',h.pot);
 $('heal').title=tr('use');$('heal').setAttribute('aria-label',tr('use')+' ('+h.pot+')');
 $('closeInv').setAttribute('aria-label',tr('close'));
 $('bagBtn').setAttribute('aria-expanded',String(invMode==='bag'));$('gearBtn').setAttribute('aria-expanded',String(invMode==='gear'));
 if(invMode==='shop'&&!nearMerchant())invMode=null;
 if(invMode==='alchemy'&&!nearLab())invMode=null;
 $('labBtn').hidden=!nearLab();$('labLabel').textContent=tr('alchemy');$('labBtn').setAttribute('aria-expanded',String(invMode==='alchemy'));
 $('shopBtn').hidden=!nearMerchant();$('shopLabel').textContent=tr('shop');$('shopBtn').setAttribute('aria-expanded',String(invMode==='shop'));
 $('wolfBtn').hidden=!s.hero.wolf&&!(withinReach(s.hero,s.wildWolf));$('wolfLabel').textContent=companionName(s.hero.wolf||s.wildWolf);$('companionGlyph').textContent=companionIcon(s.hero.wolf||s.wildWolf);$('wolfBtn').setAttribute('aria-expanded',String(invMode==='wolf'));
 for(const [id,key] of [['bagBtn','bagLabel'],['gearBtn','gearLabel'],['journalBtn','journalLabel'],['gloryBtn','gloryLabel'],['talentBtn','talentLabel'],['wolfBtn','wolfLabel'],['labBtn','labLabel'],['shopBtn','shopLabel']]){$(id).title=$(key).textContent;$(id).setAttribute('aria-label',$(key).textContent)}
 $('skillBtn').setAttribute('aria-label',$('skillLabel').textContent);
 $('inventory').hidden=!invMode;
 if(!invMode)return;
 $('invTitle').textContent=tr(invMode==='bag'?'bag':invMode==='shop'?'shop':invMode==='wolf'?'companion':invMode==='alchemy'?'alchemy':invMode==='class'?'chooseClass':invMode==='talents'?'talents':invMode==='glory'?'glory':invMode==='journal'?'journal':'gear');
 const slot=(icon,label,qty)=>'<div class="slot"><strong aria-hidden="true">'+itemArt(label,icon)+'</strong><span>'+tr(label)+'</span>'+(qty===undefined?'':'<b class="qty">×'+qty+'</b>')+'</div>';
 if(invMode==='bag'){
   const empty='<div class="slot empty"><strong>·</strong><span>'+tr('empty')+'</span></div>';
   const magicSlots=magicTypes().map(k=>h.magic[k]>0?'<button class="slot magic-slot" data-magic="'+k+'" title="'+tr(k+'Desc')+'"><strong>'+itemArt(k,magicSpec(k).icon)+'</strong><span>'+tr(k)+'</span><small>'+tr(k+'Desc')+'</small><b class="qty">×'+h.magic[k]+'</b></button>':empty).join('');
   $('invContent').innerHTML='<div class="slots">'+(h.pot>0?slot('🧪','healthPotion',h.pot):empty)+(h.food>0?slot('🍞','ration',h.food):empty)+(h.keys>0?slot('🗝️','ironKey',h.keys):empty) +magicSlots+materialIds().map(id=>h.materials[id]>0?slot(materialIcon(id),id,h.materials[id]):empty).join('')+'</div><p class="gear-note">'+tr('bagNote')+'</p><button class="inv-use" id="usePotion" '+(h.hp<=0||h.hp>=h.max||h.pot<=0?'disabled':'')+'>'+tr('use')+'</button><button class="inv-use" id="eatFood" '+(h.hp<=0||h.sat>=100||h.food<=0?'disabled':'')+'>'+tr('eat')+'</button>';
   $('usePotion').onclick=()=>$('heal').click();$('eatFood').onclick=eatFood;document.querySelectorAll('[data-magic]').forEach(b=>b.onclick=()=>useMagic(b.dataset.magic));
 }else{
   if(invMode==='shop'){renderShop();return}
   if(invMode==='wolf'){renderWolf();return}
   if(invMode==='alchemy'){renderAlchemy();return}
   if(invMode==='class'){renderClasses();return}
   if(invMode==='talents'){renderTalents();return}
   if(invMode==='glory'){renderGlory();return}
   if(invMode==='journal'){renderJournal();return}
   const make=(id,icon,stats)=>'<button style="--rarity:'+raritySpec(gearRank(id)).color+'" class="slot weapon-pick rarity-item'+(h.weapon===id||h.armor===id?' selected':'')+'" data-equip="'+id+'" aria-pressed="'+(h.weapon===id||h.armor===id)+'"><strong>'+itemArt(id,icon)+'</strong><span>'+tr(id)+(weaponUpgrade(id)?' +'+weaponUpgrade(id):'')+'</span><small class="rarity-label">'+tr(raritySpec(gearRank(id)).id)+'</small><span>'+stats+'</span><small>'+tr('durability')+' '+h.gear[id]+'%</small><span class="durability-bar"><i style="width:'+h.gear[id]+'%"></i></span></button>';
   const picks=Object.entries(WEAPONS).filter(([id])=>owns(h,id)).map(([id,w])=>make(id,w.icon,tr('damage')+' '+Math.max(1,w.min+h.str-1+bonusDamage()+weaponUpgrade(id)+talentWeapon(id)+rarityWeapon(id)-(h.gear[id]===0?2:0))+'–'+Math.max(1,w.max+h.str-1+bonusDamage()+weaponUpgrade(id)+talentWeapon(id)+rarityWeapon(id)-(h.gear[id]===0?2:0)))).join('');
   const armors=armorIds().filter(id=>owns(h,id)).map(id=>make(id,armorSpec(id).icon,tr('defense')+' '+((h.gear[id]>0?armorSpec(id).def+rarityArmor(id):0)+talentRank('talentArmor')+artifactDefense()))).join('');
   const artifacts=[null,...h.artifacts].map(id=>'<button class="slot weapon-pick rarity-item'+(h.artifact===id?' selected':'')+'" style="--rarity:#ffe578" data-artifact="'+(id||'none')+'"><strong>'+(id?itemArt(id,artifactIcon(id)):'○')+'</strong><span>'+tr(id||'artifactNone')+'</span>'+(id?'<small>'+tr(id+'Desc')+'</small>':'')+'</button>').join('');
   $('invContent').innerHTML='<h3 class="gear-title">'+tr('chooseWeapon')+'</h3><div class="slots">'+picks+'</div><h3 class="gear-title">'+tr('chooseArmor')+'</h3><div class="slots">'+armors+'</div><h3 class="gear-title">'+tr('artifacts')+'</h3><div class="slots">'+artifacts+'</div><p class="gear-note">'+tr('artifactHint')+' '+tr('rarityHint')+'</p><div class="gear-summary">'+tr('level')+' '+h.level+' · '+tr('strength')+' '+h.str+' · '+tr('xp')+' '+h.xp+'/'+h.level*10+'</div><div class="slots">'+[['🛡️','shield'],['⛑️','helmet'],['🧥','cape'],['🥾','boots']].map(([i,n])=>slot(i,n)).join('')+'</div><p class="gear-note">'+tr('gearNote')+'</p>';
   document.querySelectorAll('[data-equip]').forEach(btn=>btn.onclick=()=>equipGear(btn.dataset.equip));document.querySelectorAll('[data-artifact]').forEach(btn=>btn.onclick=()=>equipArtifact(btn.dataset.artifact==='none'?null:btn.dataset.artifact));
 }
}
function equipGear(id){
 const h=s.hero;if(h.hp<=0||attackBusy()||!gearIds().includes(id)||!owns(h,id))return;
 stopWalking();if(armorIds().includes(id))h.armor=id;else h.weapon=id;finish();
}
function consumablePrice(id){return {potion:8,food:6,antidote:9,sunScroll:15,wardScroll:12}[id]}
function shopBuy(id){
 const h=s.hero;if(h.hp<=0||attackBusy()||!nearMerchant())return;
 const gear=gearIds().includes(id),price=gear?gearPrice(id):consumablePrice(id);
 if(!Number.isFinite(price)||gear&&owns(h,id)||!gear&&!(s.merchant.stock[id]>0))return;
 if(h.gold<price){notice='poor';render();return}
 h.gold-=price;if(gear){h.gear[id]=100;h.rarities[id]=0}else{s.merchant.stock[id]--;if(id==='potion')h.pot++;else if(id==='food')h.food++;else h.magic[id]++}
 sound('coin');notice='bought';finish();
}
function repairGear(){
 const h=s.hero,cost=repairCost();if(h.hp<=0||attackBusy()||!nearMerchant()||!cost)return;
 if(h.gold<cost){notice='poor';render();return}
 h.gold-=cost;h.gear[h.weapon]=100;h.gear[h.armor]=100;sound('click');notice='repaired';finish();
}
function renderPetAlert(h){const w=livingWolf(),box=$('petAlert'),button=$('petQuickFeed');const hungry=w&&w.sat<=25,starved=!w&&h.wolf?.deathCause==='deathHunger';box.hidden=h.hp<=0||(!hungry&&!starved);if(box.hidden)return;$('petAlertText').textContent=hungry?companionIcon(w)+' '+tr('petHungry')+' · '+w.sat+'%':tr('petStarved');button.hidden=!hungry;button.disabled=!hungry||!h.food||!withinReach(h,w);button.textContent='🍖 '+tr('wolfFeed')+' · +45%';if(hungry&&!h.food)$('petAlertText').textContent+=' · '+tr('companionNoFood');else if(hungry&&!withinReach(h,w))$('petAlertText').textContent+=' · '+tr('companionNear');button.onclick=feedWolf}
function renderWolf(){
 const h=s.hero,w=livingWolf(),near=withinReach(h,s.wildWolf);
 if(w){
  $('invContent').innerHTML='<div class="wolf-card"><strong>'+companionIcon(w)+' '+companionName(w)+'</strong><p>♥ '+w.hp+'/'+w.max+' HP · ★ '+tr('level')+' '+w.level+'</p><div class="wolf-track"><i style="width:'+100*w.hp/w.max+'%"></i></div><p>'+tr('xp')+' '+w.xp+'/'+w.level*8+' · '+tr('damage')+' '+(1+w.level)+'</p><p>'+tr('wolfFollow')+'</p><p>🍖 '+tr('satiety')+' '+w.sat+'%</p><div class="wolf-track pet-sat-track"><i style="width:'+w.sat+'%"></i></div></div><button class="inv-use" id="feedWolf" '+(!h.food||(w.hp>=w.max&&w.sat>=100)||!withinReach(h,w)?'disabled':'')+'>'+tr('wolfFeed')+' · +45% '+tr('satiety')+'</button>';
  const skill=w.species==='leopard'?'petBreath':'petHowl',cd=w.skillCd||0,combo=w.comboCd||0,nearHero=dist(h,w)<=4;
  $('invContent').innerHTML+='<div class="pet-skills"><p class="gear-note">'+tr(skill+'Desc')+'</p><button class="inv-use" id="petSkill" '+(cd||!nearHero||(w.species==='leopard'&&!petTarget(w))?'disabled':'')+'>'+tr(skill)+' · '+(cd?tr('petWait')+' '+cd:tr('petReady'))+'</button><p class="gear-note">'+tr('petComboDesc')+'</p><button class="inv-use" id="petCombo" '+(combo||!nearHero||!petTarget(w,true)?'disabled':'')+'>'+tr('petCombo')+' · '+(combo?tr('petWait')+' '+combo:tr('petReady'))+'</button></div>';
  $('feedWolf').onclick=feedWolf;$('petSkill').onclick=()=>petAbility(false);$('petCombo').onclick=()=>petAbility(true);
 }else{
  $('invContent').innerHTML='<p class="gear-note">'+tr(h.wolf?.deathCause==='deathHunger'?'petStarved':h.wolf?'companionDead':'companionNear')+'</p><button class="inv-use" id="tameWolf" '+(!near||!h.food?'disabled':'')+'>'+tr('tame')+'</button>';
  $('tameWolf').onclick=tameWolf;
 }
}
function renderAlchemy(){
 const h=s.hero,describe=cost=>Object.entries(cost).map(([id,n])=>materialIcon(id)+' '+tr(id)+' ×'+n).join(' · ');
 const materials=materialIds().map(id=>'<div class="slot"><strong>'+itemArt(id,materialIcon(id))+'</strong><span>'+tr(id)+'</span><b>×'+h.materials[id]+'</b></div>').join('');
 const cards=Object.entries(recipes()).map(([id,cost])=>'<button class="recipe" data-craft="'+id+'" '+(!canPayMaterials(cost)||h.hp<=0?'disabled':'')+'><strong>'+(id==='potion'?'🧪':magicSpec(id).icon)+' '+tr(id==='potion'?'healthPotion':id)+'</strong><span>'+describe(cost)+'</span><b>'+tr('craft')+'</b></button>').join('');
 const n=weaponUpgrade(),cost=upgradePrice(),price=10*(n+1);
 $('invContent').innerHTML='<h3 class="gear-title">'+tr('ingredients')+'</h3><div class="slots">'+materials+'</div><h3 class="gear-title">'+tr('recipes')+'</h3><div class="recipes">'+cards+'</div><h3 class="gear-title">'+tr('weaponUpgrade')+'</h3><p class="gear-note">'+WEAPONS[h.weapon].icon+' '+tr(h.weapon)+' +'+n+' / +3</p><button class="inv-use" id="upgradeWeapon" '+(n>=3||!canPayMaterials(cost)||h.gold<price||h.hp<=0?'disabled':'')+'>'+(n>=3?tr('upgradeLimit'):tr('upgrade')+' → +'+(n+1)+' · '+describe(cost)+' · 🪙 '+price)+'</button>';
 document.querySelectorAll('[data-craft]').forEach(b=>b.onclick=()=>craftItem(b.dataset.craft));$('upgradeWeapon').onclick=upgradeWeapon;
}
function renderJournal(){
 const h=s.hero,a=h.story,chapter=Math.min(5,Math.floor((s.depth-1)/5)+1);
 const shards=Array.from({length:5},(_,i)=>'<span class="sun-fragment '+(a.shards.includes(i+1)?'lit':'')+'">☀</span>').join('');
 const quests=questSpecs().map(([id,icon,n,total,gold,pot])=>{const claimed=a.claimed.includes(id);return '<div class="quest-card"><strong>'+icon+' '+tr(id)+'</strong><p>'+tr(id+'Desc')+'</p><div class="medal-track"><i style="width:'+Math.min(100,100*n/total)+'%"></i></div><small>'+Math.min(n,total)+'/'+total+' · '+tr('reward')+': 🪙 '+gold+' · 🧪 '+pot+'</small><button data-quest="'+id+'" '+(claimed||n<total||h.hp<=0?'disabled':'')+'>'+tr(claimed?'claimed':'claim')+'</button></div>'}).join('');
 $('invContent').innerHTML='<div class="story-card"><strong>☀ '+tr('story')+'</strong><p>'+tr('storyIntro')+'</p><h3>'+tr('chapter')+' '+chapter+' · '+tr('chapter'+chapter)+'</h3><p>'+tr('shards')+' '+a.shards.length+'/5</p><div class="sun-fragments">'+shards+'</div>'+(a.shards.length===5?'<p>'+tr('storyDone')+'</p><button id="replayVictory">'+tr('viewVictory')+'</button>':'')+'</div><p class="gear-note">'+tr('secretHint')+'</p><div class="quest-list">'+quests+'</div>';
 if(a.completed&&$('replayVictory'))$('replayVictory').onclick=openVictory;
 document.querySelectorAll('[data-quest]').forEach(b=>b.onclick=()=>claimQuest(b.dataset.quest));
}
function renderGlory(){
 const h=s.hero,r=h.run,medals=medalSpecs().map(([id,icon,value,target])=>{const got=!!glory.medals[id];return '<div class="medal-card '+(got?'earned':'locked')+'"><strong>'+icon+' '+tr(id)+'</strong><small>'+tr(id+'Desc')+'</small><div class="medal-track"><i style="width:'+Math.min(100,100*(got?target:value)/target)+'%"></i></div><span>'+(got?'✓':Math.min(value,target)+'/'+target)+'</span></div>'}).join('');
 const stat=(label,n)=>'<div class="glory-stat"><span>'+tr(label)+'</span><b>'+n+'</b></div>';
 const records=glory.records.map((a,i)=>'<div class="record-row"><b>#'+(i+1)+' '+classSpec(a.classId).icon+' '+tr(a.classId)+'</b><span>'+tr('floor')+' '+Math.max(1,Number(a.depth)||1)+' · '+tr('level')+' '+Math.max(1,Number(a.level)||1)+' · ⚔ '+(Number(a.kills)||0)+' · 👑 '+(Number(a.bosses)||0)+'</span><small>'+tr(a.reason==='victory'?'victoryRecord':a.reason==='fallen'?'fallen':'abandoned')+(a.reason==='fallen'?' · '+tr('deathCause')+': '+deathText(a.deathCause):'')+'</small></div>').join('');
 $('invContent').innerHTML='<h3 class="gear-title">'+tr('runStats')+'</h3><div class="glory-grid">'+stat('floor',s.depth)+stat('level',h.level)+stat('bosses',h.bosses)+runFields().map(k=>stat(k,r[k])).join('')+'</div><h3 class="gear-title">'+tr('medals')+' · '+medalSpecs().filter(([id])=>glory.medals[id]).length+'/10</h3><div class="medal-grid">'+medals+'</div><h3 class="gear-title">'+tr('records')+'</h3><div class="glory-grid">'+stat('bestDepth',glory.bestDepth)+stat('bestLevel',glory.bestLevel)+stat('completedRuns',glory.completed)+'</div><p class="gear-note">'+tr('localRecords')+'</p><div class="record-list">'+(records||'<p class="gear-note">'+tr('noRecords')+'</p>')+'</div>';
}
function renderTalents(){
 const h=s.hero,tree=talentTree(h.classId),cards=tree.map(([id,icon],i)=>{
  const rank=talentRank(id),unlocked=h.level>=2+i*2&&(i===0||talentRank(tree[i-1][0])>0),pips=Array.from({length:3},(_,n)=>'<i class="'+(n<rank?'lit':'')+'"></i>').join('');
  const req=unlocked?'':tr('requires')+' · '+tr('level')+' '+(2+i*2)+(i?' · '+tr(tree[i-1][0]):'');
  return (i?'<div class="talent-connector">│</div>':'')+'<div class="talent-node '+(!unlocked?'locked':'')+'"><div><strong>'+icon+' '+tr(id)+'</strong><span class="talent-pips">'+pips+'</span></div><p>'+tr(id+'Desc')+'</p>'+(req?'<small>'+req+'</small>':'')+'<button data-learn="'+id+'" '+(!canLearnTalent(id)?'disabled':'')+'>'+tr(rank===3?'talentMax':'learn')+' · '+rank+'/3</button></div>';
 }).join('');
 $('invContent').innerHTML='<div class="talent-head"><strong>'+classSpec(h.classId).icon+' '+tr(h.classId)+'</strong><b>🌟 '+tr('talentPoints')+': '+talentPoints()+'</b></div><p class="gear-note">'+tr('talentHint')+'</p><div class="talent-tree">'+cards+'</div>';
 document.querySelectorAll('[data-learn]').forEach(b=>b.onclick=()=>learnTalent(b.dataset.learn));
}
function renderClasses(){
 const cards=classIds().map(id=>{const v=classSpec(id);return '<button class="class-card" data-class="'+id+'">'+classPortrait(id)+'<strong>'+tr(id)+'</strong><span>♥ '+v.hp+' HP · '+tr('strength')+' '+v.str+'</span><span>'+tr(v.weapon)+'</span><b>'+tr(id+'Skill')+'</b><small>'+tr(id+'Desc')+' · '+tr('cooldown')+' '+v.cd+'</small></button>'}).join('');
 $('invContent').innerHTML='<p class="gear-note">'+tr('classDesc')+'</p><div class="class-grid">'+cards+'</div>';
 document.querySelectorAll('[data-class]').forEach(b=>b.onclick=()=>newGame(b.dataset.class));
}
let homeOpen=false,homeChoosing=false,victoryOpen=false;
function renderVictory(){const h=s.hero;$('victoryTitle').textContent=tr('victoryTitle');$('victoryStory').textContent=tr('victoryStory');$('victoryStats').textContent=classSpec(h.classId).icon+' '+tr(h.classId)+' · '+tr('level')+' '+h.level+' · '+tr('floor')+' '+s.depth+' · ⚔ '+h.run.kills+' · ☀ 5/5';$('victoryContinue').textContent=tr('endless');$('victoryContinue').hidden=h.hp<=0;$('victoryHome').textContent=tr('mainMenu')}
function openVictory(){if(!s.hero.story.completed)return;stopWalking();setSettings(false);invMode=null;renderInventory();victoryOpen=true;$('victoryScreen').hidden=false;renderVictory();if(typeof $('victoryHome').focus==='function')$('victoryHome').focus()}
function closeVictory(){victoryOpen=false;$('victoryScreen').hidden=true;s.hero.story.victorySeen=true;save()}
$('victoryContinue').onclick=()=>{closeVictory();render()};$('victoryHome').onclick=()=>{closeVictory();openHome()};
function renderHome(){
 $('startIntro').textContent=tr('frozenIntro');$('startChoose').textContent=tr('chooseYourHero');$('startBack').textContent=tr('backMenu');$('homeBtn').textContent='☀ '+tr('mainMenu');
 $('continueGame').textContent='▶ '+tr('continueGame');$('continueGame').hidden=newPlayer||s.hero.hp<=0;
 $('startNew').textContent='✦ '+tr(newPlayer?'beginAdventure':'startNew');
 $('startSummary').textContent=newPlayer?tr('noAdventure'):tr('savedAdventure')+' · '+tr(s.hero.classId)+' · '+tr('floor')+' '+s.depth+' · '+tr('level')+' '+s.hero.level+' · ♥ '+Math.max(0,s.hero.hp)+'/'+s.hero.max;
 if(!newPlayer&&s.hero.hp<=0)$('startSummary').textContent+=' · '+tr('deathCause')+': '+deathText(s.hero.deathCause);
 $('startSelection').hidden=!homeChoosing;
 if(homeChoosing){$('startClasses').innerHTML=classIds().map(id=>{const v=classSpec(id);return '<button type="button" class="class-card start-class" style="--class-accent:'+v.color+'" data-start-class="'+id+'">'+classPortrait(id)+'<strong>'+tr(id)+'</strong><span>♥ '+v.hp+' HP · '+tr('strength')+' '+v.str+'</span><b>'+tr(id+'Skill')+'</b><small>'+tr(id+'Desc')+'</small></button>'}).join('');document.querySelectorAll('[data-start-class]').forEach(b=>b.onclick=()=>newGame(b.dataset.startClass))}
}
function openHome(){
 if(victoryOpen)closeVictory();stopWalking();setSettings(false);invMode=null;homeOpen=true;homeChoosing=newPlayer||s.hero.hp<=0;$('startScreen').hidden=false;$('gameShell').hidden=true;renderHome();
}
function closeHome(){
 homeOpen=false;homeChoosing=false;$('startScreen').hidden=true;$('gameShell').hidden=false;
}
function continueAdventure(){
 if(newPlayer||s.hero.hp<=0)return;
 closeHome();notice='saved';finish();
}
function newGame(id){
 if(!classIds().includes(id))return;
 if(!newPlayer&&s.hero.hp>0&&!confirm(tr('confirm')))return;
 stopWalking();if(!newPlayer){updateGlory();archiveRun(s.hero.hp<=0?'fallen':'abandoned')}newPlayer=false;closeHome();medalToast=[];s=build(1,null,id);normalizeExploration();normalizeClass(s.hero);invMode=null;wolfFx=null;magicFx=[];shotFx=[];foeFx=[];attackFx=null;particles=[];enemyHit=null;heroHit=null;notice='start';finish();
}
function renderShop(){
 const h=s.hero;
 const offer=(id,icon,label,price,disabled,info)=>'<button class="slot weapon-pick" data-buy="'+id+'" '+(disabled?'disabled':'')+'><strong>'+itemArt(label,icon)+'</strong><span>'+tr(label)+'</span><b>🪙 '+price+'</b><small>'+info+'</small></button>';
 const gears=gearIds().filter(id=>!owns(h,id)).map(id=>offer(id,armorIds().includes(id)?armorSpec(id).icon:WEAPONS[id].icon,id,gearPrice(id),h.gold<gearPrice(id),tr('buy'))).join('');
 const goods=Object.entries(s.merchant.stock).map(([id,n])=>offer(id,id==='potion'?'🧪':id==='food'?'🍞':magicSpec(id).icon,id==='potion'?'healthPotion':id==='food'?'ration':id,consumablePrice(id),n<=0||h.gold<consumablePrice(id),n>0?'×'+n:tr('soldOut'))).join('');
 $('invContent').innerHTML='<p class="gear-note">🪙 '+h.gold+'</p><div class="slots">'+gears+goods+'</div><button id="repairGear" class="inv-use" '+(!repairCost()||h.gold<repairCost()?'disabled':'')+'>'+tr('repair')+' · 🪙 '+repairCost()+'</button>';
 document.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>shopBuy(b.dataset.buy));$('repairGear').onclick=repairGear;
}
function toggleInventory(mode){stopWalking();setSettings(false);invMode=invMode===mode?null:mode;renderInventory()}
function renderMedalNotice(){
 const el=$('medalNotice');el.hidden=!medalToast.length;el.textContent=medalToast.length?'🏅 '+tr('achievementUnlocked')+': '+medalToast.map(tr).join(' · '):'';
}
$('medalNotice').onclick=()=>{medalToast=[];renderMedalNotice()};
function renderTopHud(h){
 const pct=(a,b)=>Math.max(0,Math.min(100,100*a/Math.max(1,b)))+'%';
 const label=(id,value)=>{$(id).title=value;$(id).setAttribute('aria-label',value)};
 const hp=Math.max(0,h.hp)+'/'+h.max;
 $('topHud').setAttribute('aria-label',tr('characterStats'));
 $('mapHP').textContent=hp;$('mapLife').style.width=pct(h.hp,h.max);label('hudHealth',tr('hp')+' '+hp);
 $('hudFloorValue').textContent=s.depth;label('hudFloor',tr('floor')+' '+s.depth);
 $('mapGold').textContent=h.gold;label('hudGold',tr('gold')+' '+h.gold);
 $('hudPotValue').textContent=h.pot;label('hudPot',tr('pot')+' '+h.pot);
 $('hudKeysValue').textContent=h.keys;label('hudKeys',tr('keys')+' '+h.keys);
 $('hudSatValue').textContent=h.sat+'%';$('hudSatBar').style.width=pct(h.sat,100);label('hudSat',tr('satiety')+' '+h.sat+'%');
 $('hudLevelValue').textContent='Lv.'+h.level;$('hudXPValue').textContent=h.xp+'/'+h.level*10+' XP';$('hudXPBar').style.width=pct(h.xp,h.level*10);label('hudLevel',tr('level')+' '+h.level+' · '+tr('xp')+' '+h.xp+'/'+h.level*10);
 $('hudClass').textContent=classSpec(h.classId).icon+' '+tr(h.classId);label('hudClass',tr(h.classId));
 const w=livingWolf();$('hudPet').hidden=!w;
 if(w){$('hudPetIcon').textContent=companionIcon(w);$('hudPetName').textContent=companionName(w);$('hudPetValue').textContent=w.hp+'/'+w.max+' · 🍖 '+w.sat+'% · ★ '+w.level;$('hudPetBar').style.width=pct(w.hp,w.max);label('hudPet',companionName(w)+' '+w.hp+'/'+w.max+' HP · '+tr('level')+' '+w.level+' · '+tr('satiety')+' '+w.sat+'%')}
 $('bossCount').textContent=h.bosses;label('hudBoss',tr('bosses')+': '+h.bosses);
 const effects=Object.entries(h.effects).filter(([k,v])=>v>0&&['might','ward','poison'].includes(k));if(h.guard>0)effects.push(['guard',h.guard]);
 $('hudEffects').hidden=!effects.length;$('hudEffects').innerHTML=effects.map(([k,v])=>'<span class="hud-pill effect effect-'+k+'">'+({might:'🔶',ward:'🛡',poison:'☠',guard:'❄️'}[k])+' '+tr(k==='ward'?'wardScroll':k==='guard'?'knightSkill':k)+' '+v+'</span>').join('');
}
function render(){
 renderMapLegend();renderAccount();if(victoryOpen)renderVictory();const h=s.hero;if(homeOpen)renderHome();else drawWorld();zoomUI();audioUI();renderMedalNotice();const region=regionSpec(s.depth);
 $('settingsHeading').textContent=tr('settings');$('settingsBtnLabel').textContent=tr('settings');$('settingsBtn').title=tr('settings');$('settingsBtn').setAttribute('aria-label',tr('settings'));$('settingsClose').setAttribute('aria-label',tr('close'));$('helpHeading').textContent=tr('help');
 $('regionPanel').style.setProperty('--region-accent',region.accent);$('regionName').textContent=region.icon+' '+tr(region.id);$('regionDepth').textContent=tr('floor')+' '+s.depth;$('regionDesc').textContent=tr(region.id+'Desc');
 renderTopHud(h);
 const boss=bossAlive();$('bossPanel').hidden=!boss;
 if(boss){$('bossName').textContent=tr(monsterName(boss));$('bossHP').textContent=boss.hp+'/'+boss.maxHp;$('bossBar').style.width=Math.max(0,100*boss.hp/boss.maxHp)+'%'}
 $('log').textContent=h.hp<=0?tr('dead')+' · '+tr('deathCause')+': '+deathText(h.deathCause):tr(notice);renderPetAlert(h);$('stop').textContent=tr('stop');$('wait').textContent=tr('wait');$('restart').textContent=tr('restart');$('hint').textContent=tr('hint')+' '+tr('explore')+' '+tr('dungeonHint')+' '+tr('magicHint')+' '+tr('shopHint')+' '+tr('bossHint')+' '+tr('wolfHint')+' '+tr('alchemyHint')+' '+tr('classHint')+' '+tr('regionHint')+' '+tr('audioHint')+' '+tr('diagonalHint')+' '+tr('secretHint')+' '+tr('rarityHint')+' '+tr('mapHint');document.documentElement.lang=lang;document.documentElement.dir=['ar','he','fa','ur'].includes(lang)?'rtl':'ltr';
 renderInventory();
}
function hitHero(raw,magic=false,cause='deathUnknown'){
 const h=s.hero,damage=Math.max(0,raw-(magic?0:armorDefense())-(h.effects.ward>0?2:0)-(h.guard>0?3:0));
 if(!magic)wear(h.armor,2);heroDamage(damage,cause);
 if(damage){sound('hurt');heroHit=Date.now();if(!['levelup','bossWin'].includes(notice))notice='hurt'}
 return damage;
}
function bossDanger(e){
 const h=s.hero,free=(x,y)=>inside(x,y)&&!opaque(x,y)&&!s.enemies.some(a=>a.x===x&&a.y===y);
 // A three-tile strike always leaves a legal one-step escape when one exists.
 const vertical=[{x:h.x,y:h.y-1},{x:h.x,y:h.y},{x:h.x,y:h.y+1}];
 const horizontal=[{x:h.x-1,y:h.y},{x:h.x,y:h.y},{x:h.x+1,y:h.y}];
 const options=[];
 if(horizontal.some(q=>q.x!==h.x&&free(q.x,q.y)))options.push(vertical);
 if(vertical.some(q=>q.y!==h.y&&free(q.x,q.y)))options.push(horizontal);
 return (options.length?options[rand(options.length)]:[{x:h.x,y:h.y}]).filter(q=>inside(q.x,q.y)&&!opaque(q.x,q.y));
}
function enemyStep(e,target){
 const h=s.hero,w=livingWolf(),dirs=directions8(),start=e.y*W+e.x;
 const blocked=new Set(s.enemies.filter(a=>a!==e).map(a=>a.y*W+a.x));
 for(const a of [h,w,s.wildWolf,s.merchant,s.lab])if(a)blocked.add(a.y*W+a.x);
 if(e.kind!==1||e.boss){
  for(const t of s.traps)if(!t.spent)blocked.add(t.y*W+t.x);
  for(const t of s.regionTiles)if(!t.spent&&t.kind!=='spring')blocked.add(t.y*W+t.x);
 }
 blocked.delete(start);
 const prev=new Int32Array(W*H);prev.fill(-1);prev[start]=start;
 const queue=[start];let best=start,bestDist=dist(e,target);
 for(let i=0;i<queue.length;i++){
  const id=queue[i],x=id%W,y=Math.floor(id/W),p={x,y},d=dist(p,target);
  if(d<bestDist){best=id;bestDist=d}
  if(id!==start&&adjacent(p,target)){best=id;break}
  for(const [dx,dy] of dirs){
   const nx=x+dx,ny=y+dy,k=ny*W+nx;
   if(!stepAllowed(x,y,nx,ny)||opaque(nx,ny)||blocked.has(k)||prev[k]!==-1)continue;
   prev[k]=id;queue.push(k);
  }
 }
 if(best===start)return null;
 while(prev[best]!==start)best=prev[best];
 return {x:best%W,y:Math.floor(best/W)};
}
function mageRetreat(e,h){
 const w=livingWolf(),cells=directions8().map(([dx,dy])=>({x:e.x+dx,y:e.y+dy})).filter(p=>
  stepAllowed(e.x,e.y,p.x,p.y)&&!opaque(p.x,p.y)&&!s.enemies.some(a=>a.x===p.x&&a.y===p.y)&&
  ![h,w,s.wildWolf,s.merchant,s.lab].some(a=>a&&a.x===p.x&&a.y===p.y)&&
  !s.traps.some(a=>!a.spent&&a.x===p.x&&a.y===p.y)&&!s.regionTiles.some(a=>!a.spent&&a.kind!=='spring'&&a.x===p.x&&a.y===p.y)&&
  dist(p,h)>dist(e,h)&&dist(p,h)<=4&&lineVisible(p.x,p.y,h.x,h.y));
 return cells.sort((a,b)=>dist(b,h)-dist(a,h))[0]||null;
}
function enemyTurn(){
 const h=s.hero;if(h.story.victoryPending)return;
 s.turn++;countRun('turnCount');hungerTurn();if(h.cooldown>0)h.cooldown--;if(h.hp>0){tickEffects();if(h.hp>0&&!h.story.victoryPending){petHungerTurn();wolfTurn()}}
 if(h.story.victoryPending)return;
 for(const e of s.enemies){
   if(h.hp<=0)break;
   if(!e.boss&&e.frozen>0){e.frozen--;continue}
   const d=dist(e,h),close=adjacent(e,h),los=d<=7&&lineVisible(e.x,e.y,h.x,h.y),base=1+Math.floor(s.depth/4);
   if(los)e.pursuit={x:h.x,y:h.y,until:s.turn+5};
   if(e.boss){
     if(e.charge){
       const hit=e.charge.some(q=>q.x===h.x&&q.y===h.y),w=livingWolf(),wolfHit=w&&e.charge.some(q=>q.x===w.x&&q.y===w.y);
       for(const q of e.charge)if(isVisible(q.x,q.y))magicBurst(q.x,q.y,['#d8bc83','#ff723c','#bd88fc'][e.variant%3],['sun','fire','shadow'][e.variant%3]);
       e.charge=null;e.cooldown=3;if(wolfHit){const hp=w.hp;damageWolf(4+Math.floor(s.depth/5));foeAttack(e,w,hp-w.hp,'boss')}if(hit){const damage=hitHero(5+Math.floor(s.depth/5),e.variant!==0,monsterName(e));foeAttack(e,h,damage,'boss');notice='bossBlast'}continue;
     }
     e.cooldown=Math.max(0,(e.cooldown||0)-1);
     if(los&&d<=3&&e.cooldown===0){e.charge=bossDanger(e);sound('warning');notice='bossCharge';stopWalking();continue}
   }
   if(e.kind===3&&los&&!close&&d>=2&&d<=4&&s.turn%2===0){const damage=hitHero(base+1,true,monsterName(e));foeAttack(e,h,damage,'ranged');magicBurst(h.x,h.y,'#ab8cff','lightning');notice='mageShot';stopWalking();continue}
   const w=livingWolf();if(w&&adjacent(e,w)&&(!close||s.turn%2===0)){if(e.kind!==4||s.turn%2===0){const hp=w.hp;damageWolf(base+(e.boss?2:0));foeAttack(e,w,hp-w.hp)}continue}
   if(close){
     if(!e.boss&&e.kind===3&&s.turn%2!==0){const p=mageRetreat(e,h);if(p){e.x=p.x;e.y=p.y;continue}}
     if(e.kind===4&&s.turn%2!==0)continue;
     const damage=hitHero(base+(e.boss?2:e.kind===4?2:e.kind===2?1:0),false,monsterName(e));foeAttack(e,h,damage);
     if(e.kind===0&&damage>0&&s.turn%4===0&&h.effects.poison===0){h.effects.poison=4;notice='poisoned'}continue;
   }
   if(!los&&(!e.pursuit||e.pursuit.until<s.turn)){delete e.pursuit;continue}
   const target=los?h:e.pursuit;
   if(!los&&dist(e,target)<=1){delete e.pursuit;continue}
   const next=enemyStep(e,target);if(next){e.x=next.x;e.y=next.y}
   else if(!los)delete e.pursuit;
 }
 if(h.guard>0)h.guard--;if(h.hp<=0)notice='dead';
}
let lastAudioDead=false;
function finish(){updateVision();const h=s.hero;if(h.story.victoryPending){delete h.story.victoryPending;h.hp=Math.max(1,h.hp);delete h.deathCause;notice='victory'}updateGlory();if(h.hp<=0&&!lastAudioDead)sound('dead');lastAudioDead=h.hp<=0;save();render();if(h.story.completed&&!h.story.victorySeen&&!homeOpen)openVictory()}
function directions8(){return [[0,-1],[1,0],[0,1],[-1,0],[-1,-1],[1,-1],[-1,1],[1,1]]}
function cornerClear(x,y,nx,ny){
 if(x===nx||y===ny)return true;
 // One wall or a trap beside the step is fine; two solid corners are not.
 return !(opaque(nx,y)&&opaque(x,ny));
}
function stepAllowed(x,y,nx,ny){
 return inside(x,y)&&inside(nx,ny)&&Math.max(Math.abs(nx-x),Math.abs(ny-y))===1&&!s.map[ny][nx]&&cornerClear(x,y,nx,ny);
}
function adjacent(a,b){
 return !!a&&!!b&&Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))===1&&cornerClear(a.x,a.y,b.x,b.y);
}
function withinReach(a,b){return !!a&&!!b&&((a.x===b.x&&a.y===b.y)||adjacent(a,b))}
function move(dx,dy){let h=s.hero;if(h.hp<=0||attackBusy())return;let x=h.x+dx,y=h.y+dy;if(!stepAllowed(h.x,h.y,x,y))return;
 if(x===s.stairs.x&&y===s.stairs.y&&bossAlive()&&!s.enemies.some(e=>e.x===x&&e.y===y)){notice='bossLocked';stopWalking();render();return}
 if(wildAt(x,y)){if(h.food>0&&!livingWolf()){tameWolf();return}const a=s.wildWolf;a.x=h.x;a.y=h.y;}
 const d=doorAt(x,y);if(d){if(!h.keys){notice='doorLocked';stopWalking();render();return}h.keys--;d.open=true;sound('door');notice='doorOpened'}
 let e=s.enemies.find(a=>a.x===x&&a.y===y);if(e){const w=WEAPONS[h.weapon],damage=Math.max(1,w.min+rand(w.max-w.min+1)+h.str-1+bonusDamage()+weaponUpgrade()+talentWeapon(h.weapon)+rarityWeapon()-weaponPenalty());wear(h.weapon,3);sound('hit',h.weapon);beginAttack(h,e,damage);e.hp-=damage;notice='hit';if(e.hp<=0){rewardKill(e)}}else{const w=livingWolf();if(w&&w.x===x&&w.y===y){w.x=h.x;w.y=h.y}h.x=x;h.y=y;sound('step');let item=s.items.find(a=>a.x===x&&a.y===y);if(item){s.items=s.items.filter(a=>a!==item);if(item.kind==='coin'){awardGold(5);sound('coin');notice='coin'}else if(item.kind==='key'){h.keys++;notice='keyFound'}else if(item.kind==='food'){h.food++;notice='foodFound'}else if(item.kind==='material'){h.materials[item.materialId]++;notice='ingredientFound'}else if(item.kind==='gear'){receiveGear(item.gearId,item.rarity)}else if(magicTypes().includes(item.kind)){h.magic[item.kind]++;notice='magicFound'}else{h.pot++;notice='potion'}}const chest=s.chests.find(a=>a.x===x&&a.y===y&&!a.open);if(chest){chest.open=true;countRun('chestsOpened');sound('chest');awardGold(15);h.pot++;h.food++;notice='chestOpened'}
 lootSecret(x,y);stepRegion(x,y);if(h.hp<=0){notice='dead';finish();return}
 const trap=activeTrap(x,y);if(trap){sound('trap');trap.spent=true;heroDamage(trap.kind==='fire'?4:3,trap.kind==='fire'?'deathFire':'deathSpikes');heroHit=Date.now();notice=trap.kind==='fire'?'trapFire':'trapSpikes';stopWalking();if(h.hp<=0){notice='dead';finish();return}}
 if(s.merchant&&x===s.merchant.x&&y===s.merchant.y){stopWalking();invMode='shop'}
 if(s.lab&&x===s.lab.x&&y===s.lab.y){stopWalking();invMode='alchemy'}
 if(x===s.stairs.x&&y===s.stairs.y){s.turn++;countRun('turnCount');hungerTurn();if(h.cooldown>0)h.cooldown--;if(h.guard>0)h.guard--;if(h.hp>0)tickEffects();if(h.hp>0)petHungerTurn();if(h.hp<=0){notice='dead';finish();return}s=build(s.depth+1,h);invMode=null;wolfFx=null;magicFx=[];shotFx=[];foeFx=[];particles=[];sound('down');notice='down';finish();return}}enemyTurn();finish()}
// Tap once to walk automatically; tap the same direction or Stop to halt.
let walkTimer=null,walkDir=null,walkTarget=null,walkPath=[];
function stopWalking(){
 clearInterval(walkTimer);walkTimer=null;walkDir=null;walkTarget=null;walkPath=[];
 document.querySelectorAll('[data-dir]').forEach(b=>{b.classList.remove('held');b.setAttribute('aria-pressed','false')});
}
function startWalking(dx,dy){
 if(walkDir&&walkDir[0]===dx&&walkDir[1]===dy){stopWalking();return}
 stopWalking();if(s.hero.hp<=0)return;
 walkDir=[dx,dy];
 document.querySelectorAll('[data-dir]').forEach(b=>{const active=b.dataset.dir===dx+','+dy;b.classList.toggle('held',active);b.setAttribute('aria-pressed',String(active))});
 const step=()=>{
   if(attackBusy())return;
   const h=s.hero,x=h.x+dx,y=h.y+dy,depth=s.depth;
   if(h.hp<=0||!stepAllowed(h.x,h.y,x,y)){stopWalking();return}
   const enemy=s.enemies.some(e=>e.x===x&&e.y===y);
   if(doorAt(x,y)&&!h.keys){notice='doorLocked';stopWalking();render();return}
   move(dx,dy);
   if(enemy||invMode||s.depth!==depth||s.hero.hp<=0||s.enemies.some(e=>adjacent(e,s.hero))){stopWalking()}
 };
 step();if(walkDir)walkTimer=setInterval(step,180);
}
document.querySelectorAll('[data-dir]').forEach(b=>{
 b.setAttribute('aria-pressed','false');
 b.addEventListener('click',()=>startWalking(...b.dataset.dir.split(',').map(Number)));
});
$('stop').onclick=stopWalking;
window.addEventListener('blur',stopWalking);
window.addEventListener('pagehide',stopWalking);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopWalking()});
document.addEventListener('keydown',e=>{
 if(homeOpen||victoryOpen)return;
 if(['SELECT','INPUT','TEXTAREA'].includes(e.target.tagName)||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key==='Escape'||(e.code==='Space'&&e.target.tagName!=='BUTTON')){e.preventDefault();stopWalking();if(e.key==='Escape'){setSettings(false);if(invMode){invMode=null;renderInventory()}}return}
 let d={Numpad7:[-1,-1],Numpad8:[0,-1],Numpad9:[1,-1],Numpad4:[-1,0],Numpad6:[1,0],Numpad1:[-1,1],Numpad2:[0,1],Numpad3:[1,1]}[e.code]||{ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0],q:[-1,-1],e:[1,-1],z:[-1,1],c:[1,1]}[e.key.length===1?e.key.toLowerCase():e.key];
 if(d){e.preventDefault();if(!e.repeat)startWalking(...d)}
});
// Shortest walkable route with eight-way movement. Avoid monsters and stairs
// unless the player deliberately selects that tile.
function findRoute(gx,gy){
 const h=s.hero;
 if(!inside(gx,gy)||!isSeen(gx,gy)||s.map[gy][gx])return null;
 const start=h.y*W+h.x,goal=gy*W+gx;
 const prev=new Int32Array(W*H);prev.fill(-1);prev[start]=start;
 const blocked=new Set(s.enemies.filter(e=>isVisible(e.x,e.y)).map(e=>e.y*W+e.x));
 if(s.wildWolf&&isVisible(s.wildWolf.x,s.wildWolf.y)&&h.food>0&&!livingWolf())blocked.add(s.wildWolf.y*W+s.wildWolf.x);
 for(const t of s.traps)if(!t.spent&&isSeen(t.x,t.y))blocked.add(t.y*W+t.x);
 for(const t of s.regionTiles)if(!t.spent&&t.kind!=='spring'&&isSeen(t.x,t.y))blocked.add(t.y*W+t.x);
 for(const d of s.doors)if(!d.open&&!h.keys)blocked.add(d.y*W+d.x);
 blocked.add(s.stairs.y*W+s.stairs.x);blocked.delete(goal);blocked.delete(start);
 const queue=[start];
 for(let i=0;i<queue.length&&prev[goal]===-1;i++){
   const id=queue[i],x=id%W,y=Math.floor(id/W);
   for(const [dx,dy] of directions8()){
     const nx=x+dx,ny=y+dy,k=ny*W+nx;
     if(!stepAllowed(x,y,nx,ny)||!isSeen(nx,ny)||blocked.has(k)||prev[k]!==-1)continue;
     prev[k]=id;queue.push(k);
   }
 }
 if(prev[goal]===-1)return null;
 const route=[];for(let k=goal;k!==start;k=prev[k])route.push({x:k%W,y:Math.floor(k/W)});
 return route.reverse();
}
function walkTo(x,y){
 if(victoryOpen)return;stopWalking();if(s.hero.hp<=0||attackBusy())return;
 if(x===s.hero.x&&y===s.hero.y){drawWorld();return}
 const target=s.enemies.find(e=>e.x===x&&e.y===y);if(target&&rangedAttack(target))return;
 if(!isSeen(x,y)){notice='unseen';render();return}
 const secret=s.secret;
 if(secret&&!secret.open&&secret.door.x===x&&secret.door.y===y){
  if(revealSecret())return;
  const p=secret.approach;if(isSeen(p.x,p.y))walkTo(p.x,p.y);else{notice='blocked';render()}return;
 }
 if(wildAt(x,y)&&withinReach(s.hero,{x,y})&&s.hero.food>0&&!livingWolf()){tameWolf();return}
 const initial=findRoute(x,y);
 if(initial===null){notice='blocked';render();return}
 if(!initial.length){if(nearLab()&&s.lab.x===x&&s.lab.y===y){invMode='alchemy';render()}else if(nearMerchant()&&s.merchant.x===x&&s.merchant.y===y){invMode='shop';render()}else drawWorld();return}
 walkTarget={x,y};walkPath=initial;
 const step=()=>{
   if(attackBusy())return;
   if(!walkTarget||s.hero.hp<=0){stopWalking();return}
   const p=findRoute(x,y);
   if(p===null){stopWalking();notice='blocked';render();return}
   if(!p.length){stopWalking();drawWorld();return}
   const n=p[0],h=s.hero,depth=s.depth,enemy=s.enemies.some(e=>e.x===n.x&&e.y===n.y),nearBefore=new Set(s.enemies.filter(e=>adjacent(e,h)));
   if(doorAt(n.x,n.y)&&!h.keys){notice='doorLocked';stopWalking();render();return}
   walkPath=p.slice(1);
   move(n.x-h.x,n.y-h.y);
   if(enemy||invMode||s.depth!==depth||s.hero.hp<=0||s.enemies.some(e=>adjacent(e,s.hero)&&!nearBefore.has(e))||(s.hero.x===x&&s.hero.y===y)){stopWalking();drawWorld()}
 };
 step();if(walkTarget)walkTimer=setInterval(step,180);
}
function mapTileAt(e){
 const r=canvas.getBoundingClientRect(),w=canvas.clientWidth,h=canvas.clientHeight;
 const scale=Math.min(w/(W*T),h/(H*T));
 if(!scale)return null;
 const px=e.clientX-r.left-canvas.clientLeft-(w-W*T*scale)/2;
 const py=e.clientY-r.top-canvas.clientTop-(h-H*T*scale)/2;
 const x=Math.floor((px/scale/camera.z+camera.x)/T),y=Math.floor((py/scale/camera.z+camera.y)/T);
 return px>=0&&py>=0&&px<W*T*scale&&py<H*T*scale&&inside(x,y)?{x,y}:null;
}
canvas.addEventListener('click',e=>{const p=mapTileAt(e);if(p)walkTo(p.x,p.y)});
canvas.addEventListener('pointermove',e=>{canvas.title=mapObjectLabel(mapTileAt(e))});canvas.addEventListener('pointerleave',()=>{canvas.title=''});
function eatFood(){
 stopWalking();const h=s.hero;if(h.hp<=0||attackBusy())return;
 if(!h.food||h.sat>=100){notice='noFood';render();return}
 h.food--;h.sat=Math.min(100,h.sat+45);notice='ate';enemyTurn();finish();
}
function shoot(e,color,delay=0,kind=null){
 const h=s.hero,k=kind||(h.weapon==='bow'?'arrow':h.weapon==='staff'?'lightning':'spark');
 shotFx.push({x:h.x*T+16,y:h.y*T+16,tx:e.x*T+16,ty:e.y*T+16,color,kind:k,at:Date.now()+delay});
 magicBurst(e.x,e.y,color,k,delay+230);magicFx.push({x:e.x*T+16,y:e.y*T+16,color:'#b5efff',kind:'frost',start:Date.now()+delay+230});
}
function rangedAttack(e){
 const h=s.hero,w=WEAPONS[h.weapon];
 if(!w.range||!isVisible(e.x,e.y)||dist(h,e)>w.range+talentRange(h.weapon)||adjacent(h,e)||attackBusy())return false;
 const damage=Math.max(1,w.min+rand(w.max-w.min+1)+h.str-1+bonusDamage()+weaponUpgrade()+talentWeapon(h.weapon)+rarityWeapon()-weaponPenalty());
 wear(h.weapon,3);sound('hit',h.weapon);shoot(e,w.color);e.hp-=damage;notice='hit';if(e.hp<=0)rewardKill(e);enemyTurn();finish();return true;
}
function useClassSkill(){
 stopWalking();const h=s.hero,cls=classSpec(h.classId);if(h.hp<=0||attackBusy()||h.cooldown>0)return;
 const targets=s.enemies.filter(e=>isVisible(e.x,e.y)&&(h.classId!=='assassin'||dist(h,e)<=2+talentRank('talentShadow'))&&(h.classId!=='queen'||dist(h,e)<=4)).sort((a,b)=>dist(h,a)-dist(h,b));
 if(h.classId!=='knight'&&!targets.length){notice='noTarget';render();return}
 h.cooldown=talentCooldown()+1;sound('magic');notice='skillUsed';
 if(h.classId==='knight'){h.guard=4+talentRank('talentGuard');magicBurst(h.x,h.y,'#b4eaff','shield')}
 else if(h.classId==='queen'){
  magicBurst(h.x,h.y,'#b8efff','frost');
  for(const e of targets){magicBurst(e.x,e.y,'#b8efff','frost');e.hp-=talentSkillDamage();if(e.hp<=0)rewardKill(e);else if(!e.boss)e.frozen=Math.max(e.frozen||0,2+talentRank('talentFrost'))}
 }
 else{
  const chosen=h.classId==='wizard'?targets:[targets[0]];
  for(const e of chosen){const dmg=talentSkillDamage();shoot(e,h.classId==='wizard'?'#ff9a50':cls.color,0,h.classId==='wizard'?'fire':h.classId==='archer'?'arrow':'shadow');if(h.classId==='archer')shoot(e,cls.color,100,'arrow');e.hp-=dmg;if(e.hp<=0)rewardKill(e)}
 }
 enemyTurn();finish();
}
function useMagic(id){
 stopWalking();const h=s.hero;
 if(h.hp<=0||attackBusy()||!magicTypes().includes(id)||!h.magic[id])return;
 const targets=s.enemies.filter(e=>isVisible(e.x,e.y)).sort((a,b)=>dist(a,h)-dist(b,h));
 if((id==='sunScroll'||id==='venom')&&!targets.length){notice='noTarget';render();return}
 if(id==='antidote'&&!h.effects.poison){notice='noPoison';render();return}
 h.magic[id]--;sound('magic');
 const m=magicSpec(id);magicBurst(h.x,h.y,m.color,({might:'fire',wardScroll:'ward',antidote:'cleanse',venom:'venom',sunScroll:'sun'})[id]||'spark');
 if(id==='might'){h.effects.might=13;notice='mightUsed'}
 if(id==='wardScroll'){h.effects.ward=11;notice='wardUsed'}
 if(id==='antidote'){h.effects.poison=0;notice='antidoteUsed'}
 if(id==='venom'){targets[0].poison=3;magicBurst(targets[0].x,targets[0].y,m.color,'venom');notice='venomUsed'}
 if(id==='sunScroll'){
   notice='sunUsed';for(const e of targets){e.hp-=5;magicBurst(e.x,e.y,m.color,'sun');if(e.hp<=0)rewardKill(e)}
 }
 enemyTurn();finish();
}
$('skillBtn').onclick=useClassSkill;
$('talentBtn').onclick=()=>toggleInventory('talents');
$('journalBtn').onclick=()=>toggleInventory('journal');
$('gloryBtn').onclick=()=>{medalToast=[];renderMedalNotice();toggleInventory('glory')};
$('bagBtn').onclick=()=>toggleInventory('bag');
$('gearBtn').onclick=()=>toggleInventory('gear');
$('wolfBtn').onclick=()=>toggleInventory('wolf');
$('shopBtn').onclick=()=>{if(nearMerchant())toggleInventory('shop')};
$('labBtn').onclick=()=>{if(nearLab())toggleInventory('alchemy')};
$('closeInv').onclick=()=>{invMode=null;renderInventory()};
$('heal').onclick=()=>{stopWalking();if(attackBusy())return;let h=s.hero;if(h.hp<=0)return;if(!h.pot||h.hp===h.max){notice='none';render();return}h.pot--;countRun('potionsUsed');sound('heal');h.hp=Math.min(h.max,h.hp+8+artifactHeal());magicBurst(h.x,h.y,'#a6f2ac','heal');notice='healed';enemyTurn();finish()};
$('wait').onclick=()=>{stopWalking();if(attackBusy())return;if(s.hero.hp>0){enemyTurn();finish()}};
$('restart').onclick=()=>{stopWalking();invMode='class';renderInventory()};
$('lang').onchange=e=>{lang=e.target.value;try{localStorage.setItem('sun-pixel-lang',lang)}catch(e){}render()};$('zoomOut').onclick=()=>changeZoom(zoomIndex-1);$('zoomIn').onclick=()=>changeZoom(zoomIndex+1);$('zoomReset').onclick=()=>changeZoom(0);$('miniMap').addEventListener('click',e=>{const p=miniTileAt(e);if(p&&isSeen(p.x,p.y))walkTo(p.x,p.y)});setupAudio();
 $('homeBtn').onclick=openHome;$('continueGame').onclick=continueAdventure;$('startNew').onclick=()=>{homeChoosing=true;renderHome()};$('startBack').onclick=()=>{homeChoosing=false;renderHome()};
 const startCover=$('startCover'),coverReady=()=>$('startScreen').classList.toggle('cover-ready',!!startCover.naturalWidth);
 startCover.addEventListener('load',coverReady);startCover.addEventListener('error',coverReady);if(startCover.complete)coverReady();
 $('snowfield').innerHTML=Array.from({length:36},(_,i)=>'<i style="--left:'+((i*37)%100)+'%;--size:'+(1+i%4)+'px;--fall:'+(7+i%9)+'s;--delay:-'+((i*13)%19)+'s"></i>').join('');
 // Shared account, read-only balance. No client-side point awards.
 let accountClient=null,accountUser=null,accountTotal=null,accountEpoch=0,accountBusy=false,accountStatus='authLoading';
 let cloudRow=null,cloudKnown=false,cloudBusy=false,cloudEpoch=0,cloudStatus='';
 function renderAccount(){
  $('accountTitle').textContent=tr('account');$('accountBtn').textContent=accountUser?'👤 ✓':'👤 '+tr('login');$('accountBtn').setAttribute('aria-label',tr('account'));$('accountClose').setAttribute('aria-label',tr('close'));
  $('accountEmailLabel').textContent=tr('email');$('accountPasswordLabel').textContent=tr('password');$('accountLogin').textContent=tr('login');$('accountLogout').textContent=tr('logout');$('accountRefresh').textContent=tr('authRefresh');$('accountCenter').textContent=tr('accountCenter');$('accountLocal').textContent=tr('authLocal');
  $('accountStatus').textContent=accountStatus?tr(accountStatus):'';$('accountForm').hidden=!accountClient||!!accountUser;$('accountSigned').hidden=!accountUser;
  $('accountIdentity').textContent=accountUser?.email||'';$('spBalance').hidden=!accountUser;$('spBalance').title=tr('spTotal');$('spBalance').setAttribute('aria-label',tr('spTotal'));$('spTotalValue').textContent=accountTotal===null?'—':String(accountTotal);
  for(const id of ['accountLogin','accountLogout','accountRefresh'])$(id).disabled=accountBusy||cloudBusy;renderCloud();
 }
 async function readAccountBalance(){
  const id=accountUser?.id,epoch=++accountEpoch;accountTotal=null;renderAccount();if(!id||!accountClient)return;
  try{const {data,error}=await accountClient.from('sunpoints_balances').select('project_id,balance').eq('user_id',id);if(epoch!==accountEpoch||id!==accountUser?.id)return;if(error)throw error;accountTotal=(data||[]).reduce((n,a)=>n+(Number(a.balance)||0),0);accountStatus=''}
  catch(e){if(epoch===accountEpoch)accountStatus='authUnavailable'}renderAccount();
 }
 function applyAccountSession(session){
  const user=session?.user||null,changed=user?.id!==accountUser?.id;accountUser=user;accountStatus='';
  if(changed||!user){accountEpoch++;accountTotal=null;cloudEpoch++;cloudRow=null;cloudKnown=false;cloudBusy=false;cloudStatus='';}
  renderAccount();if(user&&(changed||accountTotal===null))void readAccountBalance();if(user&&changed)void checkCloud()
 }
 function validCloudState(a){
  const obj=v=>v&&typeof v==='object'&&!Array.isArray(v),int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
  if(!obj(a)||!int(a.depth,1,100000)||!int(a.turn,0,100000000)||!Array.isArray(a.map)||a.map.length!==H||!a.map.every(row=>Array.isArray(row)&&row.length===W&&row.every(x=>x===0||x===1)))return false;
  const pos=p=>obj(p)&&int(p.x,0,W-1)&&int(p.y,0,H-1),h=a.hero;
  if(!pos(h)||!pos(a.stairs)||a.map[h.y][h.x]||a.map[a.stairs.y][a.stairs.x]||!classIds().includes(h.classId)||!int(h.hp,0,1000000)||!int(h.max,1,1000000)||h.hp>h.max||!int(h.level,1,100000)||!int(h.gold,0,1000000000)||!int(h.pot,0,1000000))return false;
  for(const k of ['enemies','items','doors','traps','chests','regionTiles'])if(!Array.isArray(a[k])||a[k].length>W*H||!a[k].every(pos))return false;
  if(!Array.isArray(a.seen)||a.seen.length!==W*H||!a.seen.every(v=>typeof v==='boolean'||v===0||v===1))return false;
  if(!obj(h.run)||typeof h.run.id!=='string'||!obj(h.story)||!Array.isArray(h.story.shards)||!obj(h.gear)||!obj(h.magic)||!obj(h.materials)||!obj(h.effects))return false;
  for(const p of [a.merchant,a.lab,a.wildWolf,h.wolf])if(p&&!pos(p))return false;
  if(a.secret&&(!pos(a.secret.door)||!pos(a.secret.approach)||!pos(a.secret.treasure)||!Array.isArray(a.secret.cells)||!a.secret.cells.every(pos)))return false;
  return a.enemies.every(e=>int(e.kind,0,5)&&Number.isFinite(e.hp)&&Number.isFinite(e.maxHp));
 }
 function cloudBackupKey(){return accountUser?'sun-pixel-cloud-backup-v1:'+accountUser.id:null}
 function hasCloudBackup(){try{return !!(cloudBackupKey()&&localStorage.getItem(cloudBackupKey()))}catch(e){return false}}
 function renderCloud(){
  for(const [id,k] of [['cloudTitle','cloudTitle'],['cloudSave','cloudSave'],['cloudLoad','cloudLoad'],['cloudRefresh','cloudRefresh'],['cloudBackup','cloudBackup'],['cloudInfo','cloudInfo']])$(id).textContent=tr(k);
  $('cloudStatus').textContent=cloudStatus?tr(cloudStatus):cloudKnown&&!cloudRow?tr('cloudEmpty'):'';
  const a=cloudRow?.state;
  $('cloudDetails').textContent=a&&validCloudState(a)?tr(a.hero.classId)+' · '+tr('floor')+' '+a.depth+' · '+tr('level')+' '+a.hero.level+' · '+new Date(cloudRow.updated_at).toLocaleString():'';
  $('cloudSave').disabled=!accountUser||cloudBusy||accountBusy||!cloudKnown||newPlayer;
  $('cloudLoad').disabled=!accountUser||cloudBusy||accountBusy||!cloudKnown||!a||!validCloudState(a);
  $('cloudRefresh').disabled=!accountUser||cloudBusy||accountBusy;
  $('cloudBackup').disabled=!accountUser||cloudBusy||accountBusy||!hasCloudBackup();
 }
 function cloudCurrent(id,epoch){return accountUser?.id===id&&cloudEpoch===epoch}
 async function checkCloud(){
  const id=accountUser?.id;if(!id||!accountClient||cloudBusy)return;
  const epoch=++cloudEpoch;cloudBusy=true;cloudKnown=false;cloudStatus='cloudChecking';renderAccount();
  try{const {data,error}=await accountClient.from('sun_pixel_saves').select('revision,updated_at,state').eq('user_id',id).maybeSingle();if(!cloudCurrent(id,epoch))return;if(error)throw error;cloudRow=data;cloudKnown=true;cloudStatus=''}
  catch(e){if(cloudCurrent(id,epoch)){cloudRow=null;cloudStatus='cloudError'}}
  finally{if(cloudCurrent(id,epoch)){cloudBusy=false;renderAccount()}}
 }
 async function saveCloud(){
  const id=accountUser?.id;if(!id||!accountClient||cloudBusy||accountBusy||!cloudKnown||newPlayer)return;
  stopWalking();if(attackBusy())return;
  const snapshot=JSON.parse(JSON.stringify(s));if(!validCloudState(snapshot)){cloudStatus='cloudError';renderAccount();return}
  const old=cloudRow;if(old&&!confirm(tr('cloudOverwrite')))return;
  const epoch=++cloudEpoch;cloudBusy=true;cloudStatus='cloudChecking';renderAccount();
  try{
   const q=accountClient.from('sun_pixel_saves');
   const res=old?await q.update({state:snapshot}).eq('user_id',id).eq('revision',old.revision).select('revision,updated_at,state').maybeSingle():await q.insert({user_id:id,state:snapshot}).select('revision,updated_at,state').single();
   if(!cloudCurrent(id,epoch))return;
   if(res.error?.code==='23505'||(!res.error&&!res.data)){cloudKnown=false;cloudStatus='cloudConflict';return}
   if(res.error)throw res.error;cloudRow=res.data;cloudKnown=true;cloudStatus='cloudSaved';
  }catch(e){if(cloudCurrent(id,epoch)){cloudKnown=false;cloudStatus='cloudError'}}
  finally{if(cloudCurrent(id,epoch)){cloudBusy=false;renderAccount()}}
 }
 function replaceLocalFromCloud(a,backup=true){
  if(!validCloudState(a)||!window.location?.reload)throw Error('Invalid save');
  stopWalking();if(attackBusy())throw Error('Busy');
  if(backup&&!newPlayer)localStorage.setItem(cloudBackupKey(),JSON.stringify(s));
  localStorage.setItem(key,JSON.stringify(a));window.location.reload();
 }
 async function restoreCloud(){
  const id=accountUser?.id;if(!id||!accountClient||cloudBusy||accountBusy||!cloudKnown||!cloudRow||!confirm(tr('cloudRestore')))return;
  const epoch=++cloudEpoch,revision=cloudRow.revision;cloudBusy=true;renderAccount();
  try{const {data,error}=await accountClient.from('sun_pixel_saves').select('revision,updated_at,state').eq('user_id',id).maybeSingle();if(!cloudCurrent(id,epoch))return;if(error)throw error;if(!data||data.revision!==revision){cloudKnown=false;cloudStatus='cloudConflict';return}replaceLocalFromCloud(data.state)}
  catch(e){if(cloudCurrent(id,epoch))cloudStatus='cloudError'}
  finally{if(cloudCurrent(id,epoch)){cloudBusy=false;renderAccount()}}
 }
 $('cloudRefresh').onclick=()=>void checkCloud();$('cloudSave').onclick=()=>void saveCloud();$('cloudLoad').onclick=()=>void restoreCloud();
 $('cloudBackup').onclick=()=>{if(!accountUser||cloudBusy||accountBusy||!confirm(tr('cloudBackupConfirm')))return;try{replaceLocalFromCloud(JSON.parse(localStorage.getItem(cloudBackupKey())),false)}catch(e){cloudStatus='cloudError';renderAccount()}};
 function showAccount(open){if(open){stopWalking();setSettings(false);invMode=null;renderInventory()}$('accountPanel').hidden=!open;$('accountBtn').setAttribute('aria-expanded',String(open));if(!open)$('accountPassword').value='';renderAccount()}
 $('accountBtn').onclick=()=>showAccount($('accountPanel').hidden);$('accountClose').onclick=()=>showAccount(false);
 $('accountForm').onsubmit=async e=>{e.preventDefault();if(!accountClient||accountBusy)return;accountBusy=true;accountStatus='authLoading';renderAccount();const email=$('accountEmail').value.trim(),password=$('accountPassword').value;$('accountPassword').value='';
  try{const {data,error}=await accountClient.auth.signInWithPassword({email,password});if(error)throw error;applyAccountSession(data.session)}catch(e){accountStatus='authError'}finally{accountBusy=false;renderAccount()}};
 $('accountLogout').onclick=async()=>{if(!accountClient||accountBusy)return;accountBusy=true;renderAccount();try{const {error}=await accountClient.auth.signOut({scope:'local'});if(error)throw error;applyAccountSession(null)}catch(e){accountStatus='authLogoutError'}finally{accountBusy=false;renderAccount()}};
 $('accountRefresh').onclick=()=>void readAccountBalance();
 function startAccount(){
  if(accountClient)return;
  try{if(!window.supabase?.createClient)throw Error('SDK unavailable');accountClient=window.supabase.createClient("https://dodueoapkduhgwtuanrq.supabase.co","sb_publishable_lzA5o1eHgEETOHnxuTFAsw_zymDAsip",{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
   // Defer queries outside the auth callback to avoid auth-lock reentrancy.
   accountClient.auth.onAuthStateChange((_event,session)=>setTimeout(()=>applyAccountSession(session),0));
  }catch(e){accountClient=null;accountStatus='authUnavailable';renderAccount()}
 }
 function loadAccountSDK(){
  if(window.supabase?.createClient){startAccount();return}
  const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0';script.async=true;script.onload=startAccount;script.onerror=()=>{accountStatus='authUnavailable';renderAccount()};document.head.appendChild(script);
 }
 updateVision();openHome();render();if(document.head)loadAccountSDK();setInterval(()=>{if(!document.hidden&&!homeOpen&&!victoryOpen)drawWorld()},40);
