// Saltwind Vale — an original open-world adventure in one canvas file.
// A single hand-built valley: harbour town, pine forest, mill village,
// a great lake, desert ruins and a snow peak, joined by roads you can
// walk, ride on horseback, or sail across. Six linked quests, named
// villagers, slimes, collectibles, a full atlas, day cycle and
// synthesised WebAudio. No libraries, images, fonts or network requests.
'use strict';

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const W = 1280, H = 720;
const WORLD = { w: 3600, h: 2600 };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const TAU = Math.PI * 2;
// Deterministic scatter so every visit grows the same valley.
let seed = 20261224;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function rr(a, b) { return a + rnd() * (b - a); }
function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }

// ---------------------------------------------------------------- geography
// Landmarks double as quest anchors, atlas labels and zone banners.
const PLACES = [
  { id:'harbor',  name:'Gullhaven Harbour', x:700,  y:1980, r:330, icon:'⚓' },
  { id:'light',   name:'Lantern Point',     x:430,  y:2260, r:190, icon:'🗼' },
  { id:'mill',    name:'Millbrook Village', x:1560, y:1560, r:330, icon:'🌾' },
  { id:'forest',  name:'Whisperpine Forest',x:1180, y:640,  r:520, icon:'🌲' },
  { id:'ruins',   name:'Crown Ruins',       x:2080, y:520,  r:330, icon:'🏛' },
  { id:'lake',    name:'Mirror Lake',       x:2470, y:1380, r:460, icon:'⛵' },
  { id:'island',  name:'Shrine Isle',       x:2470, y:1380, r:150, icon:'⛩' },
  { id:'desert',  name:'Ember Dunes',       x:3020, y:2180, r:500, icon:'🏜' },
  { id:'oasis',   name:'Palmrest Oasis',    x:2920, y:2070, r:190, icon:'🌴' },
  { id:'peak',    name:'Aurora Peak',       x:3050, y:470,  r:430, icon:'🏔' },
  { id:'farm',    name:'Sunpetal Farm',     x:1320, y:2150, r:300, icon:'🌻' },
  { id:'meadow',  name:'Kite Meadow',       x:1650, y:1050, r:420, icon:'🪁' },
];
const place = id => PLACES.find(p => p.id === id);

// Roads: polylines the atlas draws and the ground paints under your feet.
const ROADS = [
  [[700,1980],[980,1900],[1240,1780],[1560,1620]],                 // harbour→mill
  [[1560,1560],[1620,1240],[1650,1050],[1780,800],[2080,560]],    // mill→ruins
  [[1180,760],[1280,1080],[1450,1400],[1560,1560]],               // forest→mill
  [[1560,1600],[1900,1620],[2080,1540]],                          // mill→lake shore
  [[1560,1660],[1500,1950],[1400,2150],[1050,2220],[760,2120]],   // mill→farm→harbour
  [[700,2020],[560,2160],[455,2240]],                             // harbour→lighthouse
  [[2380,1700],[2620,1900],[2820,2000],[2920,2070]],              // lake→oasis
  [[2080,560],[2480,520],[2820,500],[3020,480]],                  // ruins→peak
  [[2300,1760],[2620,2050],[2920,2070]],                          // south shore→oasis
];

// Water shapes: sea on the west, the lake, oasis pool and a river.
const LAKE = { x:2470, y:1380, rx:430, ry:300 };
const OASIS = { x:2920, y:2070, rx:150, ry:95 };
function inEllipse(x, y, e, pad=0) {
  const dx=(x-e.x)/(e.rx+pad), dy=(y-e.y)/(e.ry+pad);
  return dx*dx+dy*dy < 1;
}
function isWater(x, y) {
  if (x < 400 + Math.sin(y*0.004)*55) return true;               // the sea
  if (inEllipse(x,y,LAKE,-6) && dist(x,y,LAKE.x,LAKE.y) > 118) return true;
  if (inEllipse(x,y,OASIS,-4)) return true;
  // River running from the lake's south shore down to the sea.
  const riverX = 2250 - (y-1650)*0.9 + Math.sin(y*0.01)*40;
  if (y > 1620 && Math.abs(x-riverX) < 42) return true;
  return false;
}
function onBridge(x, y) {
  // Two plank bridges carry the roads over the river.
  return dist(x,y,1905,1625) < 95 || dist(x,y,2475,1795) < 90 ||
         dist(x,y,455,2240) < 130; // lighthouse causeway
}
function biomeAt(x, y) {
  if (isWater(x,y)) return 'water';
  if (x > 2620 && y > 1780) return 'desert';
  if (x > 2580 && y < 900) return 'snow';
  if (x > 1750 && x < 2450 && y < 850) return 'rock';
  if (x < 1750 && y < 1050) return 'forest';
  if (x < 620) return 'sand';
  return 'grass';
}

// Scattered dressing, generated once: trees, rocks, flowers, cacti, tufts.
const TREES=[], ROCKS=[], FLOWERS=[], CACTI=[], TUFTS=[], HOUSES=[], LAMPS=[];
function scatter() {
  for (let i=0;i<520;i++) {
    const x=rr(460,3520), y=rr(90,2520), b=biomeAt(x,y);
    if (b==='water'||b==='desert') continue;
    if (PLACES.some(p=>['harbor','mill'].includes(p.id)&&dist(x,y,p.x,p.y)<210)) continue;
    const pine = b==='forest'||b==='snow'||rnd()<0.35;
    TREES.push({x,y,s:rr(0.75,1.35),pine,snow:b==='snow',hue:rr(-14,14)});
  }
  for (let i=0;i<150;i++){ const x=rr(450,3540),y=rr(80,2540);
    if(!isWater(x,y)) ROCKS.push({x,y,s:rr(0.5,1.6),a:rr(0,TAU)}); }
  for (let i=0;i<700;i++){ const x=rr(440,3540),y=rr(80,2540),b=biomeAt(x,y);
    if(b==='grass'||b==='forest') FLOWERS.push({x,y,c:pick(['#ffd166','#ff8fab','#cdb4db','#ffffff','#ff9770'])}); }
  for (let i=0;i<90;i++){ const x=rr(2680,3520),y=rr(1850,2520);
    if(!isWater(x,y)) CACTI.push({x,y,s:rr(0.7,1.3)}); }
  for (let i=0;i<900;i++){ const x=rr(430,3550),y=rr(70,2550);
    if(!isWater(x,y)) TUFTS.push({x,y,a:rr(0,TAU)}); }
  // Houses: two clusters with roofs, doors, chimneys and lit windows.
  const town=(cx,cy,n,cols)=>{ for(let i=0;i<n;i++){
    const a=(i/n)*TAU+rr(-0.2,0.2), d=rr(90,230);
    HOUSES.push({x:cx+Math.cos(a)*d, y:cy+Math.sin(a)*d*0.78,
      w:rr(74,104), h:rr(58,80), roof:pick(cols), wall:pick(['#f6e7c8','#eed9b7','#f3e2d3','#e8dcc3'])}); } };
  town(700,1980,9,['#c75146','#a85751','#d08c60','#7f5539']);
  town(1560,1560,8,['#606c38','#bc6c25','#9c6644','#7f5539']);
  HOUSES.push({x:1320,y:2120,w:120,h:84,roof:'#bc4749',wall:'#f2e8cf'}); // farmhouse
  for (const [x,y] of [[640,1900],[790,2050],[1500,1480],[1630,1640],[700,2120],[1560,1400]])
    LAMPS.push({x,y});
}
scatter();

// Solid circles the walker/ rider bumps into (houses, big trees, rocks).
function solids() {
  const s = HOUSES.map(h=>({x:h.x,y:h.y+8,r:Math.max(h.w,h.h)*0.42}));
  for (const t of TREES) if (t.s>1.05) s.push({x:t.x,y:t.y+10,r:13*t.s});
  for (const r of ROCKS) if (r.s>1.1) s.push({x:r.x,y:r.y,r:16*r.s});
  s.push({x:430,y:2260,r:44});   // lighthouse
  s.push({x:1560,y:1380,r:52});  // windmill
  s.push({x:3050,y:440,r:60});   // summit shrine stones
  return s;
}
const SOLIDS = solids();

// ------------------------------------------------------------------- people
const NPCS = [
  { name:'Mira the Harbourmaster', x:735, y:1925, home:[735,1925], coat:'#c75146', hat:'#f4d35e',
    lines:['Gullhaven smells of salt and tar — home, that is.','Mind the gulls. They steal chips and secrets.'] },
  { name:'Old Fenwick', x:620, y:2060, home:[620,2060], coat:'#457b9d', hat:'#e9c46a',
    lines:['I fished Mirror Lake for forty years. The isle shrine hums at dusk.','A horse eats less than a boat, and complains more.'] },
  { name:'Tomas the Miller', x:1505, y:1490, home:[1505,1490], coat:'#606c38', hat:'#dda15e',
    lines:['The mill sails turn best when the valley breathes in.','Sunpetals make the finest festival dye.'] },
  { name:'Pippa', x:1640, y:1620, home:[1640,1620], coat:'#ef476f', hat:'#ffd166',
    lines:['I hid star shards all over the vale. Bet you cannot find them all!','Race you to the windmill! …later. I am busy.'] },
  { name:'Sage Rowan', x:2030, y:600, home:[2030,600], coat:'#5e548e', hat:'#cdb4db',
    lines:['The Crown Ruins remember a kingdom of kite-makers.','Three beacons, one aurora. That is the old recipe.'] },
  { name:'Zara of the Dunes', x:2860, y:1990, home:[2860,1990], coat:'#e76f51', hat:'#f4a261',
    lines:['Palmrest water is sweetest at dawn.','Slimes nest in the ruins east of the oasis. Careful.'] },
  { name:'Captain Brine', x:2055, y:1445, home:[2055,1445], coat:'#264653', hat:'#2a9d8f',
    lines:['My skiff is yours, traveller. She answers to the name Pickle.','Sail to Shrine Isle — the bell there has no rope, yet it rings.'] },
  { name:'Wren the Shepherd', x:1380, y:2080, home:[1380,2080], coat:'#bc6c25', hat:'#fefae0',
    lines:['Sheep counted: forty-one. Sheep present: also forty-one. A good day.','The farm sunflowers always face Aurora Peak at noon. Odd, that.'] },
];
for (const n of NPCS) { n.tx=n.x; n.ty=n.y; n.wait=rr(0,3); n.dir=1; n.step=rr(0,9); }

const HORSE = { x:820, y:2035, name:'Biscuit', dir:1, step:0 };
const BOAT  = { x:2125, y:1495, name:'Pickle', angle:-0.25 };
const SHEEP = Array.from({length:9},(_,i)=>({x:1250+ (i%3)*70+rr(-20,20),
  y:2220+Math.floor(i/3)*55+rr(-15,15), ph:rr(0,9), dir:1}));
const SLIMES = [];
function spawnSlimes() {
  SLIMES.length = 0;
  const spots=[[3150,2250],[3250,2100],[2080,640],[1980,430],[1150,520],[1300,820]];
  for (const [x,y] of spots) SLIMES.push({x,y,hp:3,ph:rr(0,9),vx:0,vy:0,flash:0,dead:0});
}
spawnSlimes();

// Collectibles and quest pickups.
const SHARDS = [], HERBS = [], CHESTS = [], PETALS = [], CRYSTALS = [];
{
  const shardSpots=[[700,1750],[1050,1200],[1180,420],[1560,1300],[2080,380],[2470,1320],
    [2920,1960],[3050,360],[430,2180],[1320,2320],[1750,1050],[2250,900],[3300,2350],
    [900,900],[2600,1650],[1900,1900],[600,1500],[3400,900],[2800,700],[1450,600]];
  for (const [x,y] of shardSpots) SHARDS.push({x,y,got:false,ph:rr(0,9)});
  for (let i=0;i<14;i++){ const x=rr(700,2400),y=rr(350,2300);
    if(!isWater(x,y)) HERBS.push({x,y,got:false}); }
  for (const [x,y] of [[2080,470],[3180,2320],[2470,1260],[1180,560]])
    CHESTS.push({x,y,opened:false});
  for (const [x,y] of [[1500,1020],[1720,980],[1600,1180],[1420,900],[1820,1120],[1280,1120]])
    PETALS.push({x,y,got:false,ph:rr(0,9)});
  for (const [x,y] of [[2180,1240],[2760,1520],[2470,1080]])
    CRYSTALS.push({x,y,got:false,ph:rr(0,9)});
}
const BEACONS = [
  { name:'Lantern Point beacon', x:430, y:2205, lit:false },
  { name:'Windmill Hill beacon', x:1560, y:1325, lit:false },
  { name:'Aurora Peak beacon',   x:3050, y:395,  lit:false },
];

// -------------------------------------------------------------------- state
const S = {
  mode:'title',            // title | play | map | help | win
  t:0, dayT:0.32,          // dayT 0..1, starts mid-morning
  px:760, py:2010, dir:1, step:0, moving:false,
  hp:6, maxHp:6, coins:12, shards:0, herbs:0,
  mount:null,              // null | 'horse' | 'boat'
  quest:0, qcount:0, slain:0,
  dialog:null, banner:null, bannerT:0, zone:'',
  swing:0, hurt:0, muted:false, paused:false,
  toast:null, toastT:0, camX:760, camY:2010, shake:0,
  started:0, finishedAt:0,
};
const keys = {};
let mouse = { x:W/2, y:H/2, down:false };

const QUESTS = [
  { title:'A Map for the Vale', hint:'Speak with Mira the Harbourmaster in Gullhaven.',
    target:()=>[735,1925] },
  { title:'Sunpetals for the Festival', hint:'Gather 5 sunpetals in Kite Meadow (north of Millbrook).',
    target:()=>{ const p=PETALS.find(p=>!p.got); return p?[p.x,p.y]:[1650,1050]; } },
  { title:'The Miller\u2019s Parcel', hint:'Bring the sunpetals to Tomas at Millbrook windmill. Biscuit the horse waits east of the harbour — press F to ride.',
    target:()=>[1505,1490] },
  { title:'Three Beacons', hint:'Light the beacons at Lantern Point, Windmill Hill and Aurora Peak (E beside each).',
    target:()=>{ const b=BEACONS.find(b=>!b.lit); return b?[b.x,b.y]:[3050,395]; } },
  { title:'Tide Crystals', hint:'Collect 3 tide crystals around Mirror Lake. Captain Brine\u2019s skiff Pickle waits on Mirror Lake\u2019s west shore — F to sail.',
    target:()=>{ const c=CRYSTALS.find(c=>!c.got); return c?[c.x,c.y]:[2470,1380]; } },
  { title:'Ring the Aurora Bell', hint:'Carry the crystals to the shrine on Aurora Peak and ring the bell (E).',
    target:()=>[3050,440] },
  { title:'Keeper of Saltwind Vale', hint:'The aurora is lit. The vale is yours — find every star shard, open every chest.',
    target:()=>[3050,440] },
];
function say(who, text) { S.dialog = { who, text }; }
function toast(text) { S.toast = text; S.toastT = 3.4; }
function advanceQuest() {
  S.quest++; S.qcount = 0;
  fanfare();
  toast('Quest complete — ' + QUESTS[S.quest].title);
}

// -------------------------------------------------------------------- audio
let AC = null;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext||window.webkitAudioContext)(); } catch(e) {} }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(f, dur=0.15, type='sine', vol=0.12, slide=0, delay=0) {
  if (S.muted || !audio()) return;
  const t0 = AC.currentTime + delay;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide), t0+dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0+dur);
  o.connect(g).connect(AC.destination); o.start(t0); o.stop(t0+dur+0.02);
}
const sPickup = () => { tone(880,0.12,'sine',0.10); tone(1318,0.18,'sine',0.09,0,0.07); };
const sTalk   = () => tone(520+Math.random()*160,0.08,'triangle',0.07);
const sSwing  = () => tone(900,0.14,'sawtooth',0.035,-650);
const sHit    = () => tone(180,0.16,'square',0.09,-90);
const sHurt   = () => tone(240,0.25,'square',0.10,-140);
const sSplash = () => tone(300,0.3,'sine',0.06,-180);
const sNeigh  = () => { tone(620,0.28,'sawtooth',0.05,240); tone(840,0.22,'sawtooth',0.04,-320,0.16); };
const sBell   = () => { tone(659,1.6,'sine',0.14); tone(988,1.3,'sine',0.07,0,0.02); tone(1318,0.9,'sine',0.05,0,0.04); };
function fanfare(){ [523,659,784,1046].forEach((f,i)=>tone(f,0.32,'triangle',0.11,0,i*0.11)); }
let ambientT = 0;
function ambient(dt) {
  ambientT -= dt;
  if (ambientT > 0 || S.mode !== 'play') return;
  ambientT = 4.5;
  const chord = pick([[262,330,392],[220,262,330],[196,247,294],[174,220,262]]);
  chord.forEach(f => tone(f, 3.8, 'sine', 0.016));
  if (Math.random() < 0.6) tone(pick([1568,1760,2093]), 0.14, 'sine', 0.02, -300, 1.2); // bird
}

// ------------------------------------------------------------------- update
function blocked(x, y, forBoat) {
  if (x < 60 || y < 60 || x > WORLD.w-60 || y > WORLD.h-60) return true;
  const water = isWater(x,y) && !onBridge(x,y);
  if (forBoat) return !water && dist(x,y,BOAT.x,BOAT.y) > 0 && !isWater(x,y);
  if (water) return true;
  for (const s of SOLIDS) if (dist(x,y,s.x,s.y) < s.r*0.72) return true;
  return false;
}
function tryMove(dx, dy) {
  const forBoat = S.mount === 'boat';
  // Axis-separated movement so you slide along walls, shores and tree lines.
  if (!blocked(S.px+dx, S.py, forBoat)) S.px += dx;
  if (!blocked(S.px, S.py+dy, forBoat)) S.py += dy;
  if (S.mount === 'horse') { HORSE.x = S.px; HORSE.y = S.py; }
  if (S.mount === 'boat')  { BOAT.x = S.px; BOAT.y = S.py; }
}

function nearestInteract() {
  if (S.mount) return { kind:'dismount', label: S.mount==='horse' ? 'F — dismount Biscuit' : 'F — step ashore' };
  if (dist(S.px,S.py,HORSE.x,HORSE.y) < 85) return { kind:'horse', label:'F — ride Biscuit' };
  if (dist(S.px,S.py,BOAT.x,BOAT.y) < 95)  return { kind:'boat',  label:'F — sail Pickle' };
  for (const n of NPCS) if (dist(S.px,S.py,n.x,n.y) < 78)
    return { kind:'npc', npc:n, label:'E — talk to ' + n.name };
  for (const b of BEACONS) if (!b.lit && dist(S.px,S.py,b.x,b.y) < 85)
    return { kind:'beacon', beacon:b, label:'E — light the ' + b.name };
  for (const c of CHESTS) if (!c.opened && dist(S.px,S.py,c.x,c.y) < 70)
    return { kind:'chest', chest:c, label:'E — open the chest' };
  if (dist(S.px,S.py,3050,440) < 95) return { kind:'bell', label:'E — ring the Aurora Bell' };
  if (dist(S.px,S.py,2470,1380) < 95) return { kind:'shrine', label:'E — pray at the isle shrine (heals)' };
  return null;
}

function interact() {
  const it = nearestInteract();
  if (!it) return;
  if (it.kind === 'npc') {
    sTalk();
    const n = it.npc;
    if (S.quest === 0 && n.name.startsWith('Mira')) {
      say(n.name, 'You came! The aurora has gone dark over the peak, and the vale needs a keeper. ' +
        'Take my atlas (M), gather sunpetals from Kite Meadow, and ride Biscuit — he is faster than he looks.');
      advanceQuest(); return;
    }
    if (S.quest === 2 && n.name.startsWith('Tomas')) {
      say(n.name, 'Sunpetals! The festival banners will glow like bottled sunset. Now — the old recipe: ' +
        'light the three beacons, Lantern Point, my windmill hill, and Aurora Peak itself.');
      advanceQuest(); return;
    }
    say(n.name, pick(n.lines));
  } else if (it.kind === 'beacon') {
    it.beacon.lit = true; fanfare(); S.shake = 0.25;
    const lit = BEACONS.filter(b=>b.lit).length;
    toast(it.beacon.name + ' lit (' + lit + '/3)');
    if (S.quest === 3 && lit === 3) advanceQuest();
  } else if (it.kind === 'chest') {
    it.chest.opened = true; const gain = 25 + Math.floor(Math.random()*20);
    S.coins += gain; sPickup(); toast('Chest opened: +' + gain + ' coins');
  } else if (it.kind === 'bell') {
    sBell();
    if (S.quest === 5) {
      S.quest = 6; S.finishedAt = S.t; S.mode = 'win'; fanfare();
    } else say('Aurora Bell', 'The bell hums, waiting for tide crystals and three lit beacons.');
  } else if (it.kind === 'shrine') {
    S.hp = S.maxHp; sPickup(); toast('The shrine restores you. Hearts full.');
  }
}

function toggleMount() {
  if (S.mount) {
    // Step off beside the horse, or onto the nearest shore from the boat.
    if (S.mount === 'boat') {
      let placed = false;
      for (let r=40;r<220 && !placed;r+=20)
        for (let a=0;a<TAU;a+=Math.PI/8) {
          const x=S.px+Math.cos(a)*r, y=S.py+Math.sin(a)*r;
          if (!isWater(x,y) && !blocked(x,y,false)) { S.px=x; S.py=y; placed=true; break; }
        }
      if (!placed) { toast('No shore in reach — sail closer to land.'); return; }
      sSplash();
    } else { S.px += 34; }
    S.mount = null; return;
  }
  const it = nearestInteract();
  if (it && it.kind === 'horse') { S.mount='horse'; S.px=HORSE.x; S.py=HORSE.y; sNeigh(); toast('Riding Biscuit — Shift to gallop, F to dismount.'); }
  if (it && it.kind === 'boat')  { S.mount='boat';  S.px=BOAT.x;  S.py=BOAT.y;  sSplash(); toast('Sailing Pickle — steer with WASD, F to step ashore.'); }
}

function swing() {
  if (S.swing > 0 || S.mount === 'boat') return;
  S.swing = 0.32; sSwing();
  for (const sl of SLIMES) {
    if (sl.dead > 0) continue;
    if (dist(S.px,S.py,sl.x,sl.y) < 92) {
      sl.hp--; sl.flash = 0.2; sHit();
      const a = Math.atan2(sl.y-S.py, sl.x-S.px);
      sl.vx = Math.cos(a)*260; sl.vy = Math.sin(a)*260;
      if (sl.hp <= 0) { sl.dead = 14; S.slain++; S.coins += 6; sPickup();
        toast('Slime splatted! +6 coins'); }
    }
  }
}

function update(dt) {
  S.t += dt;
  S.dayT = (S.dayT + dt/420) % 1;               // a full day in seven minutes
  if (S.bannerT > 0) S.bannerT -= dt;
  if (S.toastT > 0) S.toastT -= dt;
  if (S.swing > 0) S.swing -= dt;
  if (S.hurt > 0) S.hurt -= dt;
  if (S.shake > 0) S.shake -= dt;
  ambient(dt);

  // Villagers amble around their homes; sheep graze; slimes hop at you.
  for (const n of NPCS) {
    n.wait -= dt;
    if (n.wait <= 0) { n.tx = n.home[0]+rr(-95,95); n.ty = n.home[1]+rr(-70,70); n.wait = rr(2.5,6); }
    const d = dist(n.x,n.y,n.tx,n.ty);
    if (d > 4) { n.x += (n.tx-n.x)/d*34*dt; n.y += (n.ty-n.y)/d*34*dt;
      n.dir = n.tx >= n.x ? 1 : -1; n.step += dt*7; }
  }
  for (const sh of SHEEP) { sh.ph += dt; if (Math.sin(sh.ph*0.4) > 0.92) sh.dir *= -1;
    sh.x += sh.dir*7*dt; }
  for (const sl of SLIMES) {
    if (sl.flash > 0) sl.flash -= dt;
    if (sl.dead > 0) { sl.dead -= dt; if (sl.dead <= 0) sl.hp = 3; continue; }
    sl.ph += dt*5;
    sl.x += sl.vx*dt; sl.y += sl.vy*dt; sl.vx *= 0.86; sl.vy *= 0.86;
    const d = dist(S.px,S.py,sl.x,sl.y);
    if (d < 300 && d > 46 && S.mount !== 'boat') {
      const hop = Math.max(0, Math.sin(sl.ph)) * 95;
      sl.x += (S.px-sl.x)/d*hop*dt; sl.y += (S.py-sl.y)/d*hop*dt;
    }
    if (d < 44 && S.hurt <= 0 && S.mount !== 'boat') {
      S.hp--; S.hurt = 1.1; S.shake = 0.35; sHurt();
      if (S.hp <= 0) { S.hp = S.maxHp; S.px = 760; S.py = 2010; S.mount = null;
        say('Mira the Harbourmaster', 'You washed up at the harbour, traveller. Rest, then try again.'); }
      else toast('Ouch! A slime got you. Space or click to swing your sword.');
    }
  }

  // Movement: keys, or hold the mouse to walk/ride/sail toward the pointer.
  let mx = (keys.d||keys.arrowright?1:0) - (keys.a||keys.arrowleft?1:0);
  let my = (keys.s||keys.arrowdown?1:0)  - (keys.w||keys.arrowup?1:0);
  if (mouse.down && S.mode === 'play' && !S.dialog) {
    const wx = S.camX + (mouse.x - W/2), wy = S.camY + (mouse.y - H/2);
    const d = dist(S.px,S.py,wx,wy);
    if (d > 26) { mx = (wx-S.px)/d; my = (wy-S.py)/d; }
  }
  const len = Math.hypot(mx,my);
  S.moving = len > 0.01 && !S.dialog;
  if (S.moving) {
    mx/=len; my/=len;
    const gallop = keys.shift ? 1.55 : 1;
    const speed = S.mount==='horse' ? 335*gallop : S.mount==='boat' ? 250 : 205*(keys.shift?1.35:1);
    tryMove(mx*speed*dt, my*speed*dt);
    if (mx) S.dir = mx > 0 ? 1 : -1;
    S.step += dt * (S.mount ? 11 : 9);
    if (S.mount === 'boat') BOAT.angle = Math.atan2(my, mx);
    if (S.mount === 'horse') HORSE.dir = S.dir;
  }

  // Pickups are walked (or ridden) over.
  const grab = (arr, fn) => { for (const it of arr)
    if (!it.got && dist(S.px,S.py,it.x,it.y) < 46) { it.got = true; fn(it); } };
  grab(SHARDS, () => { S.shards++; sPickup(); toast('Star shard ' + S.shards + '/' + SHARDS.length); });
  grab(HERBS,  () => { S.herbs++; if (S.hp < S.maxHp) S.hp++; sPickup(); toast('Healing herb — +1 heart'); });
  if (S.quest === 1) grab(PETALS, () => { S.qcount++; sPickup();
    toast('Sunpetal ' + S.qcount + '/5');
    if (S.qcount >= 5) advanceQuest(); });
  if (S.quest === 4) grab(CRYSTALS, () => { S.qcount++; sPickup();
    toast('Tide crystal ' + S.qcount + '/3');
    if (S.qcount >= 3) advanceQuest(); });

  // Zone banner when you cross into a named place.
  let zone = 'Saltwind Vale';
  for (const p of PLACES) if (dist(S.px,S.py,p.x,p.y) < p.r) { zone = p.name; break; }
  if (zone !== S.zone) { S.zone = zone; S.banner = zone; S.bannerT = 2.6; }

  // Camera glides after you, clamped to the valley.
  S.camX = clamp(lerp(S.camX, S.px, 1-Math.pow(0.0018, dt)), W/2-80, WORLD.w-W/2+80);
  S.camY = clamp(lerp(S.camY, S.py, 1-Math.pow(0.0018, dt)), H/2-60, WORLD.h-H/2+60);
}

// ------------------------------------------------------------------- render
function rr2(x,y,w,h,r){ ctx.beginPath(); ctx.roundRect(x,y,w,h,r); }
function circle(x,y,r,c){ ctx.fillStyle=c; ctx.beginPath(); ctx.arc(x,y,r,0,TAU); ctx.fill(); }
function ellipse(x,y,rx,ry,c){ ctx.fillStyle=c; ctx.beginPath(); ctx.ellipse(x,y,rx,ry,0,0,TAU); ctx.fill(); }

const BIOME_FILL = { grass:'#7fb069', forest:'#5d8a52', sand:'#e9d8a6',
  desert:'#e9c46a', snow:'#eef4f6', rock:'#9a8c7a', water:'#2a9d8f' };
function drawGround(vx, vy) {
  const tile = 90;
  const x0 = Math.floor((vx-W/2)/tile)*tile, x1 = vx+W/2+tile;
  const y0 = Math.floor((vy-H/2)/tile)*tile, y1 = vy+H/2+tile;
  for (let y=y0;y<y1;y+=tile) for (let x=x0;x<x1;x+=tile) {
    const cx=x+tile/2, cy=y+tile/2, b=biomeAt(cx,cy);
    ctx.fillStyle = BIOME_FILL[b];
    ctx.fillRect(x,y,tile+1,tile+1);
    // Chequered mowing / dune shading keeps big fields from looking flat.
    if (((x/tile)+(y/tile))%2===0) { ctx.fillStyle='rgba(255,255,255,0.045)';
      ctx.fillRect(x,y,tile,tile); }
    if (b==='water') {
      ctx.strokeStyle='rgba(255,255,255,0.35)'; ctx.lineWidth=2;
      const ph = Math.sin(S.t*1.6 + cx*0.02 + cy*0.013)*10;
      ctx.beginPath(); ctx.moveTo(x+14+ph,y+tile*0.55);
      ctx.quadraticCurveTo(x+tile/2+ph,y+tile*0.42,x+tile-14+ph,y+tile*0.55); ctx.stroke();
    }
    if (b==='desert') { ctx.strokeStyle='rgba(188,108,37,0.35)'; ctx.lineWidth=3;
      ctx.beginPath(); ctx.moveTo(x+6,y+tile*0.7);
      ctx.quadraticCurveTo(x+tile/2,y+tile*0.45,x+tile-6,y+tile*0.7); ctx.stroke(); }
  }
  // Sandy shore where land meets the sea and lake.
  ctx.strokeStyle='rgba(233,216,166,0.55)'; ctx.lineWidth=10;
  ctx.beginPath();
  for (let y=0;y<=WORLD.h;y+=60) { const x=400+Math.sin(y*0.004)*55;
    y===0?ctx.moveTo(x,y):ctx.lineTo(x,y); }
  ctx.stroke();
  ctx.beginPath(); ctx.ellipse(LAKE.x,LAKE.y,LAKE.rx,LAKE.ry,0,0,TAU); ctx.stroke();
  // Roads with pale centres and darker edges.
  for (const pass of [[30,'#b08968'],[22,'#d9b98c']]) {
    ctx.strokeStyle=pass[1]; ctx.lineWidth=pass[0]; ctx.lineCap='round'; ctx.lineJoin='round';
    for (const road of ROADS) { ctx.beginPath();
      road.forEach(([x,y],i)=> i?ctx.lineTo(x,y):ctx.moveTo(x,y)); ctx.stroke(); }
  }
  // Bridges over the river.
  for (const [bx,by] of [[1905,1625],[2475,1795]]) {
    ctx.save(); ctx.translate(bx,by); ctx.rotate(0.5);
    ctx.fillStyle='#8a5a3b'; ctx.fillRect(-70,-24,140,48);
    ctx.fillStyle='#a9714b';
    for (let i=-64;i<70;i+=16) ctx.fillRect(i,-24,9,48);
    ctx.fillStyle='#6f4527'; ctx.fillRect(-70,-28,140,7); ctx.fillRect(-70,21,140,7);
    ctx.restore();
  }
  // Docks at the harbour and lake shore.
  ctx.fillStyle='#8a5a3b';
  ctx.fillRect(392,1932,150,20); ctx.fillRect(392,2040,130,18);
  ctx.fillStyle='#a9714b';
  for (let i=0;i<150;i+=18) ctx.fillRect(396+i,1932,10,20);
  // Farm fields: striped crop rows.
  ctx.save(); ctx.translate(1280,2280); ctx.rotate(-0.08);
  for (let i=0;i<7;i++){ ctx.fillStyle=i%2?'#e9c46a':'#dda15e'; ctx.fillRect(-150+i*44,-95,40,190); }
  ctx.restore();
}

function drawTree(t) {
  ctx.fillStyle='rgba(0,0,0,0.18)'; ctx.beginPath();
  ctx.ellipse(t.x+8,t.y+16,26*t.s,9*t.s,0,0,TAU); ctx.fill();
  ctx.fillStyle='#6f4527'; ctx.fillRect(t.x-4*t.s,t.y,8*t.s,18*t.s);
  if (t.pine) {
    const cols = t.snow ? ['#2d6a4f','#40916c','#74c69d'] : ['#1b4332','#2d6a4f','#40916c'];
    for (let i=0;i<3;i++){ const w=(44-i*11)*t.s, y=t.y-6-i*22*t.s;
      ctx.fillStyle=cols[i]; ctx.beginPath();
      ctx.moveTo(t.x-w/2,y); ctx.lineTo(t.x+w/2,y); ctx.lineTo(t.x,y-38*t.s);
      ctx.closePath(); ctx.fill(); }
    if (t.snow) circle(t.x,t.y-72*t.s,7*t.s,'#ffffff');
  } else {
    circle(t.x,t.y-26*t.s,30*t.s,'#386641');
    circle(t.x-20*t.s,t.y-12*t.s,21*t.s,'#4c956c');
    circle(t.x+20*t.s,t.y-14*t.s,22*t.s,'#588157');
    circle(t.x-8*t.s,t.y-38*t.s,15*t.s,'#74c69d');
    for (let i=0;i<4;i++) circle(t.x+Math.sin(i*2.4+t.x)*18*t.s,
      t.y-24*t.s+Math.cos(i*1.7)*13*t.s,3.4,'#e63946'); // apples
  }
}
function drawHouse(h) {
  ctx.fillStyle='rgba(0,0,0,0.20)'; ctx.beginPath();
  ctx.ellipse(h.x+10,h.y+h.h/2+8,h.w*0.58,13,0,0,TAU); ctx.fill();
  ctx.fillStyle=h.wall; ctx.fillRect(h.x-h.w/2,h.y-h.h/2,h.w,h.h);
  ctx.strokeStyle='rgba(111,69,39,0.55)'; ctx.lineWidth=3;
  ctx.strokeRect(h.x-h.w/2,h.y-h.h/2,h.w,h.h);
  ctx.fillStyle=h.roof; ctx.beginPath();
  ctx.moveTo(h.x-h.w/2-12,h.y-h.h/2+4); ctx.lineTo(h.x,h.y-h.h/2-42);
  ctx.lineTo(h.x+h.w/2+12,h.y-h.h/2+4); ctx.closePath(); ctx.fill();
  ctx.fillStyle='rgba(255,255,255,0.18)'; ctx.beginPath();
  ctx.moveTo(h.x,h.y-h.h/2-42); ctx.lineTo(h.x+h.w/2+12,h.y-h.h/2+4);
  ctx.lineTo(h.x,h.y-h.h/2+4); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#6f4527'; ctx.fillRect(h.x-11,h.y+h.h/2-36,22,36); // door
  circle(h.x+6,h.y+h.h/2-18,2.6,'#ffd166');
  const lit = S.dayT>0.72||S.dayT<0.22;
  ctx.fillStyle=lit?'#ffe08a':'#a8dadc';
  ctx.fillRect(h.x-h.w/2+12,h.y-8,17,17); ctx.fillRect(h.x+h.w/2-29,h.y-8,17,17);
  ctx.strokeStyle='#6f4527'; ctx.lineWidth=2;
  ctx.strokeRect(h.x-h.w/2+12,h.y-8,17,17); ctx.strokeRect(h.x+h.w/2-29,h.y-8,17,17);
  // Chimney smoke curls up and drifts.
  ctx.fillStyle='#8d6e63'; ctx.fillRect(h.x+h.w/4,h.y-h.h/2-38,15,26);
  for (let i=0;i<3;i++){ const ph=(S.t*0.35+i/3)%1;
    circle(h.x+h.w/4+7+ph*26, h.y-h.h/2-46-ph*44, 6+ph*11,
      'rgba(255,255,255,'+(0.5*(1-ph))+')'); }
}
function drawPerson(x,y,coat,hat,dir,step,scale=1) {
  const bob = Math.abs(Math.sin(step))*3;
  ctx.fillStyle='rgba(0,0,0,0.22)'; ctx.beginPath();
  ctx.ellipse(x,y+24*scale,15*scale,5*scale,0,0,TAU); ctx.fill();
  ctx.strokeStyle='#3d405b'; ctx.lineWidth=6*scale; ctx.lineCap='round';
  const sw = Math.sin(step)*9*scale;
  ctx.beginPath(); ctx.moveTo(x,y+8*scale); ctx.lineTo(x+sw,y+24*scale);
  ctx.moveTo(x,y+8*scale); ctx.lineTo(x-sw,y+24*scale); ctx.stroke();
  ctx.fillStyle=coat; rr2(x-12*scale,y-16*scale-bob,24*scale,30*scale,8*scale); ctx.fill();
  ctx.fillStyle='#f2c9a0'; circle(x,y-27*scale-bob,11*scale,'#f2c9a0');
  ctx.fillStyle=hat; ctx.beginPath();
  ctx.ellipse(x,y-34*scale-bob,17*scale,6*scale,0,0,TAU); ctx.fill();
  ctx.fillRect(x-9*scale,y-47*scale-bob,18*scale,14*scale);
  circle(x+dir*4*scale,y-27*scale-bob,1.8,'#22223b');
  ctx.strokeStyle=coat; ctx.lineWidth=5*scale;
  ctx.beginPath(); ctx.moveTo(x-11*scale,y-8*scale-bob);
  ctx.lineTo(x-16*scale,y+6*scale+sw*0.6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x+11*scale,y-8*scale-bob);
  ctx.lineTo(x+16*scale,y+6*scale-sw*0.6); ctx.stroke();
}
function drawHorse(x,y,dir,step,rider) {
  const bob=Math.abs(Math.sin(step))*3;
  ctx.fillStyle='rgba(0,0,0,0.22)'; ctx.beginPath();
  ctx.ellipse(x,y+26,42,9,0,0,TAU); ctx.fill();
  ctx.strokeStyle='#7f4f24'; ctx.lineWidth=7; ctx.lineCap='round';
  for (const [ox,ph] of [[-26,0],[26,Math.PI],[-18,Math.PI],[18,0]]) {
    const sw=Math.sin(step+ph)*13;
    ctx.beginPath(); ctx.moveTo(x+ox*dir,y+8); ctx.lineTo(x+(ox+sw)*dir,y+30); ctx.stroke(); }
  ctx.fillStyle='#9c6644'; ctx.beginPath();
  ctx.ellipse(x,y-bob,42,20,0,0,TAU); ctx.fill();
  ctx.fillStyle='#7f4f24'; ctx.beginPath(); // neck + head
  ctx.ellipse(x+38*dir,y-18-bob,20,11,dir*0.7,0,TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x+56*dir,y-28-bob,15,8,dir*0.35,0,TAU); ctx.fill();
  ctx.fillStyle='#5e3a1a'; // mane + tail
  ctx.beginPath(); ctx.ellipse(x+30*dir,y-24-bob,16,7,dir*0.8,0,TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x-46*dir,y-4-bob+Math.sin(S.t*3)*3,8,20,dir*0.35,0,TAU); ctx.fill();
  circle(x+58*dir,y-32-bob,2.6,'#1d1d1d');
  ctx.fillStyle='#c75146'; rr2(x-18,y-24-bob,36,15,5); ctx.fill(); // saddle blanket
  ctx.fillStyle='#6f4527'; rr2(x-11,y-28-bob,22,10,4); ctx.fill();
  if (rider) drawPerson(x,y-34-bob,'#2a9d8f','#f4d35e',dir,step*0.4,0.92);
}
function drawBoat(x,y,angle,rider) {
  ctx.save(); ctx.translate(x,y); ctx.rotate(angle);
  ctx.fillStyle='rgba(255,255,255,0.35)'; ctx.beginPath();
  ctx.ellipse(-38,0,34,13,0,0,TAU); ctx.fill(); // wake
  ctx.fillStyle='#8a5a3b'; ctx.beginPath();
  ctx.moveTo(-42,-17); ctx.lineTo(28,-19); ctx.lineTo(50,0); ctx.lineTo(28,19);
  ctx.lineTo(-42,17); ctx.lineTo(-52,0); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#b08968'; ctx.beginPath();
  ctx.moveTo(-34,-12); ctx.lineTo(24,-13); ctx.lineTo(40,0); ctx.lineTo(24,13);
  ctx.lineTo(-34,12); ctx.closePath(); ctx.fill();
  ctx.strokeStyle='#5e3a1a'; ctx.lineWidth=4;
  ctx.beginPath(); ctx.moveTo(2,0); ctx.lineTo(2,-58); ctx.stroke();
  ctx.fillStyle='#fefae0'; ctx.beginPath(); // sail
  ctx.moveTo(4,-56); ctx.lineTo(4,-8); ctx.lineTo(36,-10); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#e63946'; ctx.beginPath();
  ctx.moveTo(4,-56); ctx.lineTo(24,-50); ctx.lineTo(4,-44); ctx.closePath(); ctx.fill();
  ctx.restore();
  if (rider) drawPerson(x-8,y-6,'#2a9d8f','#f4d35e',1,0,0.9);
}

function drawLandmarks(vx,vy) {
  const vis=(x,y,m=420)=>Math.abs(x-vx)<W/2+m&&Math.abs(y-vy)<H/2+m;
  // Aurora Peak: layered mountain with snow cap.
  if (vis(3050,440,700)) {
    ctx.fillStyle='#7d8597'; ctx.beginPath();
    ctx.moveTo(3050-430,760); ctx.lineTo(3050,120); ctx.lineTo(3050+430,760);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle='#5c677d'; ctx.beginPath();
    ctx.moveTo(3050,120); ctx.lineTo(3050+430,760); ctx.lineTo(3050,760);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle='#ffffff'; ctx.beginPath();
    ctx.moveTo(3050-128,332); ctx.lineTo(3050,120); ctx.lineTo(3050+128,332);
    ctx.lineTo(3050+62,300); ctx.lineTo(3050,352); ctx.lineTo(3050-62,300);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,0.75)'; ctx.lineWidth=9; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(2960,700); ctx.quadraticCurveTo(3120,560,3030,455); ctx.stroke();
  }
  // Crown Ruins: broken pillars and a fallen arch.
  if (vis(2080,520)) {
    ctx.fillStyle='#cfc7b8';
    for (const [ox,h] of [[-130,120],[-70,180],[70,150],[130,90]]) {
      ctx.fillRect(2080+ox-16,560-h,32,h);
      ctx.fillRect(2080+ox-23,552-h,46,14); ctx.fillRect(2080+ox-23,548,46,14);
      ctx.strokeStyle='rgba(90,80,60,0.4)'; ctx.lineWidth=2;
      for (let y=560-h+22;y<545;y+=26){ ctx.beginPath();
        ctx.moveTo(2080+ox-16,y); ctx.lineTo(2080+ox+16,y); ctx.stroke(); }
    }
    ctx.fillStyle='#b8ae9c'; ctx.fillRect(1945,368,270,26);
    ctx.save(); ctx.translate(2210,585); ctx.rotate(0.5);
    ctx.fillRect(-70,-14,140,28); ctx.restore();
  }
  // Shrine Isle: torii-like gate and stone lanterns in the lake.
  if (vis(2470,1380)) {
    ellipse(2470,1395,128,86,'#8fbc6b'); ellipse(2470,1380,112,72,'#a7c957');
    ctx.fillStyle='#bc4749';
    ctx.fillRect(2428,1300,13,86); ctx.fillRect(2499,1300,13,86);
    ctx.fillRect(2408,1286,124,15); ctx.fillRect(2420,1322,100,11);
    for (const ox of [-72,72]) { ctx.fillStyle='#8d99ae';
      ctx.fillRect(2470+ox-7,1372,14,34); ctx.fillRect(2470+ox-13,1360,26,13);
      circle(2470+ox,1386,5,'#ffe08a'); }
  }
  // Lighthouse on Lantern Point, beam sweeping after dusk.
  if (vis(430,2260)) {
    ctx.fillStyle='rgba(0,0,0,0.2)'; ctx.beginPath();
    ctx.ellipse(442,2332,52,12,0,0,TAU); ctx.fill();
    for (let i=0;i<5;i++){ ctx.fillStyle=i%2?'#e63946':'#f8f9fa';
      const w=64-i*7; ctx.fillRect(430-w/2,2325-(i+1)*42,w,42); }
    ctx.fillStyle='#264653'; ctx.fillRect(404,2088,52,26);
    circle(430,2101,13,'#ffe08a');
    ctx.fillStyle='#e63946'; ctx.beginPath();
    ctx.moveTo(398,2088); ctx.lineTo(430,2052); ctx.lineTo(462,2088);
    ctx.closePath(); ctx.fill();
    if (S.dayT>0.68||S.dayT<0.25) {
      const a=S.t*0.55;
      const g=ctx.createRadialGradient(430,2101,10,430,2101,430);
      g.addColorStop(0,'rgba(255,224,138,0.5)'); g.addColorStop(1,'rgba(255,224,138,0)');
      ctx.fillStyle=g; ctx.beginPath(); ctx.moveTo(430,2101);
      ctx.arc(430,2101,430,a-0.16,a+0.16); ctx.closePath(); ctx.fill();
    }
  }
  // Millbrook windmill, sails turning.
  if (vis(1560,1380)) {
    ctx.fillStyle='#e8dcc3'; ctx.beginPath();
    ctx.moveTo(1512,1470); ctx.lineTo(1538,1285); ctx.lineTo(1582,1285);
    ctx.lineTo(1608,1470); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#9c6644'; ctx.beginPath();
    ctx.moveTo(1528,1290); ctx.lineTo(1560,1238); ctx.lineTo(1592,1290);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle='#6f4527'; ctx.fillRect(1548,1418,24,52);
    ctx.save(); ctx.translate(1560,1305); ctx.rotate(S.t*0.5);
    for (let i=0;i<4;i++){ ctx.rotate(Math.PI/2);
      ctx.fillStyle='#fefae0'; ctx.fillRect(8,-13,118,26);
      ctx.strokeStyle='#9c6644'; ctx.lineWidth=3; ctx.strokeRect(8,-13,118,26); }
    ctx.restore(); circle(1560,1305,10,'#6f4527');
  }
  // Beacons: stone bowls that blaze once lit.
  for (const b of BEACONS) if (vis(b.x,b.y)) {
    ctx.fillStyle='#6c757d'; ctx.beginPath();
    ctx.moveTo(b.x-26,b.y+22); ctx.lineTo(b.x-13,b.y-16);
    ctx.lineTo(b.x+13,b.y-16); ctx.lineTo(b.x+26,b.y+22); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#495057'; ctx.fillRect(b.x-30,b.y-24,60,12);
    if (b.lit) {
      const fl=1+Math.sin(S.t*9+b.x)*0.16;
      const g=ctx.createRadialGradient(b.x,b.y-44,4,b.x,b.y-44,95);
      g.addColorStop(0,'rgba(255,190,80,0.75)'); g.addColorStop(1,'rgba(255,140,0,0)');
      circle(b.x,b.y-44,95,g);
      ctx.fillStyle='#ff8500'; ctx.beginPath();
      ctx.moveTo(b.x-17,b.y-22); ctx.quadraticCurveTo(b.x,b.y-86*fl,b.x+17,b.y-22);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle='#ffd166'; ctx.beginPath();
      ctx.moveTo(b.x-9,b.y-22); ctx.quadraticCurveTo(b.x,b.y-58*fl,b.x+9,b.y-22);
      ctx.closePath(); ctx.fill();
    } else { ctx.fillStyle='#3d405b'; ctx.font='bold 15px system-ui';
      ctx.textAlign='center'; ctx.fillText('unlit beacon',b.x,b.y-38); }
  }
  // Summit shrine + Aurora Bell.
  if (vis(3050,440)) {
    ctx.fillStyle='#8d99ae';
    for (const ox of [-58,58]) ctx.fillRect(3050+ox-11,398,22,86);
    ctx.fillRect(2972,382,156,18);
    const swingA = S.quest>=6 ? Math.sin(S.t*2.4)*0.28 : 0;
    ctx.save(); ctx.translate(3050,400); ctx.rotate(swingA);
    ctx.strokeStyle='#5e3a1a'; ctx.lineWidth=5;
    ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(0,22); ctx.stroke();
    ctx.fillStyle='#e9c46a'; ctx.beginPath();
    ctx.moveTo(-24,58); ctx.quadraticCurveTo(-20,20,0,18);
    ctx.quadraticCurveTo(20,20,24,58); ctx.closePath(); ctx.fill();
    ctx.fillRect(-27,56,54,9); circle(0,72,6,'#bc6c25');
    ctx.restore();
  }
  // Lamps glow at night; market stalls dress the harbour.
  for (const l of LAMPS) if (vis(l.x,l.y)) {
    ctx.strokeStyle='#3d405b'; ctx.lineWidth=5;
    ctx.beginPath(); ctx.moveTo(l.x,l.y+22); ctx.lineTo(l.x,l.y-30); ctx.stroke();
    circle(l.x,l.y-36,9,(S.dayT>0.7||S.dayT<0.24)?'#ffe08a':'#ced4da');
    if (S.dayT>0.7||S.dayT<0.24) circle(l.x,l.y-36,34,'rgba(255,224,138,0.22)');
  }
  for (const [x,y,c] of [[610,1885,'#e63946'],[815,1905,'#2a9d8f'],[700,2115,'#f4a261']])
    if (vis(x,y)) { ctx.fillStyle='#8a5a3b'; ctx.fillRect(x-42,y,84,34);
      for (let i=0;i<6;i++){ ctx.fillStyle=i%2?c:'#fefae0';
        ctx.beginPath(); ctx.moveTo(x-50+i*17,y); ctx.lineTo(x-42+i*17,y-34);
        ctx.lineTo(x-33+i*17,y); ctx.closePath(); ctx.fill(); }
      circle(x-22,y-6,8,'#ff9770'); circle(x,y-8,8,'#ffd166'); circle(x+22,y-6,8,'#95d5b2'); }
}

function drawPickups(vx,vy) {
  const vis=(x,y)=>Math.abs(x-vx)<W/2+80&&Math.abs(y-vy)<H/2+80;
  for (const f of FLOWERS) if (vis(f.x,f.y)) { circle(f.x,f.y,3,f.c); circle(f.x,f.y,1.3,'#fff3b0'); }
  for (const t of TUFTS) if (vis(t.x,t.y)) {
    ctx.strokeStyle='rgba(56,102,65,0.55)'; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(t.x,t.y);
    ctx.lineTo(t.x+Math.cos(t.a)*7,t.y-9); ctx.moveTo(t.x,t.y);
    ctx.lineTo(t.x-Math.cos(t.a)*6,t.y-7); ctx.stroke(); }
  for (const s of SHARDS) if (!s.got && vis(s.x,s.y)) {
    const bobY=Math.sin(S.t*2.6+s.ph)*5;
    circle(s.x,s.y+bobY,17,'rgba(255,209,102,0.28)');
    ctx.fillStyle='#ffd166'; ctx.save(); ctx.translate(s.x,s.y+bobY);
    ctx.rotate(Math.sin(S.t*2+s.ph)*0.25); ctx.beginPath();
    for (let i=0;i<10;i++){ const r=i%2?5:12, a=i*Math.PI/5-Math.PI/2;
      i?ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r):ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r); }
    ctx.closePath(); ctx.fill(); ctx.restore(); }
  for (const h of HERBS) if (!h.got && vis(h.x,h.y)) {
    ctx.strokeStyle='#2d6a4f'; ctx.lineWidth=3;
    for (const a of [-0.6,0,0.6]){ ctx.beginPath(); ctx.moveTo(h.x,h.y+8);
      ctx.quadraticCurveTo(h.x+a*16,h.y-4,h.x+a*22,h.y-16); ctx.stroke(); }
    circle(h.x,h.y-8,5,'#95d5b2'); }
  if (S.quest===1) for (const p of PETALS) if (!p.got && vis(p.x,p.y)) {
    const bobY=Math.sin(S.t*3+p.ph)*4;
    circle(p.x,p.y+bobY,22,'rgba(255,183,3,0.30)');
    for (let i=0;i<6;i++){ const a=i*TAU/6+S.t*0.6;
      ellipse(p.x+Math.cos(a)*10,p.y+bobY+Math.sin(a)*10,8,5,'#ffb703'); }
    circle(p.x,p.y+bobY,6,'#fb8500'); }
  if (S.quest===4) for (const c of CRYSTALS) if (!c.got && vis(c.x,c.y)) {
    const bobY=Math.sin(S.t*2.4+c.ph)*5;
    circle(c.x,c.y+bobY,26,'rgba(72,202,228,0.32)');
    ctx.fillStyle='#48cae4'; ctx.beginPath();
    ctx.moveTo(c.x,c.y-24+bobY); ctx.lineTo(c.x+13,c.y+bobY);
    ctx.lineTo(c.x,c.y+18+bobY); ctx.lineTo(c.x-13,c.y+bobY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle='#caf0f8'; ctx.beginPath();
    ctx.moveTo(c.x,c.y-24+bobY); ctx.lineTo(c.x+6,c.y+bobY);
    ctx.lineTo(c.x,c.y+10+bobY); ctx.closePath(); ctx.fill(); }
  for (const c of CHESTS) if (vis(c.x,c.y)) {
    ctx.fillStyle='#7f4f24'; rr2(c.x-26,c.y-14,52,34,5); ctx.fill();
    ctx.fillStyle=c.opened?'#5e3a1a':'#9c6644';
    rr2(c.x-26,c.y-(c.opened?30:24),52,16,7); ctx.fill();
    ctx.fillStyle='#ffd166'; ctx.fillRect(c.x-6,c.y-10,12,15);
    if (!c.opened) circle(c.x,c.y-32+Math.sin(S.t*3)*3,4,'#ffe08a'); }
  for (const r of ROCKS) if (vis(r.x,r.y)) {
    ctx.fillStyle='#8d99ae'; ctx.beginPath();
    ctx.ellipse(r.x,r.y,20*r.s,13*r.s,r.a,0,TAU); ctx.fill();
    ctx.fillStyle='#adb5bd'; ctx.beginPath();
    ctx.ellipse(r.x-5*r.s,r.y-5*r.s,12*r.s,7*r.s,r.a,0,TAU); ctx.fill(); }
  for (const c of CACTI) if (vis(c.x,c.y)) {
    ctx.strokeStyle='#2d6a4f'; ctx.lineWidth=11*c.s; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(c.x,c.y+16*c.s); ctx.lineTo(c.x,c.y-26*c.s);
    ctx.moveTo(c.x,c.y-6*c.s); ctx.lineTo(c.x-17*c.s,c.y-6*c.s);
    ctx.lineTo(c.x-17*c.s,c.y-20*c.s);
    ctx.moveTo(c.x,c.y-14*c.s); ctx.lineTo(c.x+17*c.s,c.y-14*c.s);
    ctx.lineTo(c.x+17*c.s,c.y-28*c.s); ctx.stroke();
    circle(c.x,c.y-30*c.s,4,'#ff8fab'); }
}

function drawWorld() {
  const vx=S.camX, vy=S.camY;
  ctx.save();
  const shx=S.shake>0?(Math.random()-0.5)*10*S.shake:0;
  const shy=S.shake>0?(Math.random()-0.5)*10*S.shake:0;
  ctx.translate(W/2-vx+shx, H/2-vy+shy);
  drawGround(vx,vy);
  drawPickups(vx,vy);
  // Depth-sorted living things and buildings.
  const ents=[];
  for (const h of HOUSES) ents.push({y:h.y+h.h/2, f:()=>drawHouse(h)});
  for (const t of TREES) if (Math.abs(t.x-vx)<W/2+90&&Math.abs(t.y-vy)<H/2+120)
    ents.push({y:t.y+14, f:()=>drawTree(t)});
  for (const sh of SHEEP) ents.push({y:sh.y+12, f:()=>{
    ctx.fillStyle='rgba(0,0,0,0.15)'; ctx.beginPath();
    ctx.ellipse(sh.x,sh.y+13,22,6,0,0,TAU); ctx.fill();
    ellipse(sh.x,sh.y,23,15,'#f8f9fa'); circle(sh.x-12,sh.y-8,11,'#ffffff');
    circle(sh.x+14,sh.y-9,11,'#ffffff');
    circle(sh.x+24*sh.dir,sh.y-4,8,'#495057');
    circle(sh.x+27*sh.dir,sh.y-6,1.8,'#ffffff'); }});
  for (const n of NPCS) ents.push({y:n.y+22, f:()=>{
    drawPerson(n.x,n.y,n.coat,n.hat,n.dir,n.step);
    if (dist(S.px,S.py,n.x,n.y)<260){ ctx.font='bold 14px system-ui';
      ctx.textAlign='center'; ctx.fillStyle='rgba(20,33,61,0.85)';
      const w=ctx.measureText(n.name).width+16;
      rr2(n.x-w/2,n.y-84,w,22,8); ctx.fill();
      ctx.fillStyle='#ffffff'; ctx.fillText(n.name,n.x,n.y-69); }
    const isTarget=(S.quest===0&&n.name.startsWith('Mira'))||
                   (S.quest===2&&n.name.startsWith('Tomas'));
    if (isTarget){ const bobY=Math.sin(S.t*4)*5;
      ctx.fillStyle='#ffd166'; ctx.font='bold 30px system-ui'; ctx.textAlign='center';
      ctx.fillText('!',n.x,n.y-92+bobY); } }});
  for (const sl of SLIMES) if (sl.dead<=0) ents.push({y:sl.y+16, f:()=>{
    const sq=1+Math.sin(sl.ph)*0.14;
    ctx.fillStyle='rgba(0,0,0,0.18)'; ctx.beginPath();
    ctx.ellipse(sl.x,sl.y+17,25,7,0,0,TAU); ctx.fill();
    ctx.fillStyle=sl.flash>0?'#ffffff':'#70e000'; ctx.beginPath();
    ctx.ellipse(sl.x,sl.y,26*sq,21/sq,0,Math.PI,TAU);
    ctx.quadraticCurveTo(sl.x,sl.y+22,sl.x-26*sq,sl.y); ctx.fill();
    circle(sl.x-9,sl.y-8,4,'#1b4332'); circle(sl.x+9,sl.y-8,4,'#1b4332');
    ctx.strokeStyle='#1b4332'; ctx.lineWidth=2.5; ctx.beginPath();
    ctx.arc(sl.x,sl.y+3,7,0.15*Math.PI,0.85*Math.PI); ctx.stroke();
    if (sl.hp<3){ ctx.fillStyle='rgba(0,0,0,0.4)'; ctx.fillRect(sl.x-20,sl.y-36,40,6);
      ctx.fillStyle='#70e000'; ctx.fillRect(sl.x-19,sl.y-35,38*sl.hp/3,4); } }});
  if (S.mount!=='horse') ents.push({y:HORSE.y+24, f:()=>
    drawHorse(HORSE.x,HORSE.y,HORSE.dir,HORSE.step,false)});
  if (S.mount!=='boat') ents.push({y:BOAT.y+20, f:()=>
    drawBoat(BOAT.x,BOAT.y,BOAT.angle,false)});
  ents.push({y:S.py+26, f:()=>{
    if (S.mount==='horse') drawHorse(S.px,S.py,S.dir,S.step,true);
    else if (S.mount==='boat') drawBoat(S.px,S.py,BOAT.angle,true);
    else {
      if (S.hurt>0.55 && Math.floor(S.t*14)%2===0) ctx.globalAlpha=0.45;
      drawPerson(S.px,S.py,'#2a9d8f','#f4d35e',S.dir,S.moving?S.step:0,1.05);
      ctx.globalAlpha=1;
      // Sword: rests at your side, sweeps in an arc when swung.
      const base=S.dir>0?-0.5:Math.PI+0.5;
      const a=S.swing>0?base+S.dir*(0.32-S.swing)*7:base;
      const hx=S.px+S.dir*17, hy=S.py-2;
      ctx.strokeStyle='#e9ecef'; ctx.lineWidth=5; ctx.lineCap='round';
      ctx.beginPath(); ctx.moveTo(hx,hy);
      ctx.lineTo(hx+Math.cos(a)*38,hy+Math.sin(a)*38); ctx.stroke();
      ctx.strokeStyle='#bc6c25'; ctx.lineWidth=6;
      ctx.beginPath(); ctx.moveTo(hx-Math.cos(a)*8,hy-Math.sin(a)*8);
      ctx.lineTo(hx,hy); ctx.stroke();
      if (S.swing>0){ ctx.strokeStyle='rgba(255,255,255,0.55)'; ctx.lineWidth=9;
        ctx.beginPath(); ctx.arc(S.px,S.py-6,52,a-0.7,a+0.2,S.dir<0); ctx.stroke(); }
    } }});
  ents.sort((a,b)=>a.y-b.y).forEach(e=>e.f());
  drawLandmarks(vx,vy);
  // Butterflies and gulls drift over everything.
  for (let i=0;i<7;i++){ const bx=vx+Math.sin(S.t*0.23+i*2.1)*520;
    const by=vy+Math.cos(S.t*0.31+i*1.7)*300;
    const flap=Math.sin(S.t*16+i)*5;
    ctx.fillStyle=['#ff8fab','#ffd166','#cdb4db'][i%3];
    ellipse(bx-5,by,6,3+Math.abs(flap)*0.4,'#ff8fab');
    ellipse(bx+5,by,6,3+Math.abs(flap)*0.4,'#ffd166'); }
  ctx.strokeStyle='rgba(255,255,255,0.9)'; ctx.lineWidth=2.5;
  for (let i=0;i<5;i++){ const gx=((S.t*36+i*330)%(W+200))-100+vx-W/2;
    const gy=vy-H/2+70+i*36+Math.sin(S.t*2+i)*8, f=Math.sin(S.t*7+i*2)*6;
    ctx.beginPath(); ctx.moveTo(gx-13,gy+f); ctx.quadraticCurveTo(gx,gy-6,gx,gy);
    ctx.quadraticCurveTo(gx,gy-6,gx+13,gy+f); ctx.stroke(); }
  ctx.restore();

  // Day cycle tint, golden at dusk, deep blue at night, stars after dark.
  const d=S.dayT;
  let tint=null;
  if (d>0.62&&d<0.78) tint='rgba(255,140,66,'+(0.20*Math.sin((d-0.62)/0.16*Math.PI))+')';
  else if (d>=0.78||d<0.2) tint='rgba(18,24,64,0.34)';
  else if (d>=0.2&&d<0.3) tint='rgba(255,183,120,0.13)';
  if (tint){ ctx.fillStyle=tint; ctx.fillRect(0,0,W,H); }
  if (d>=0.8||d<0.18){ ctx.fillStyle='rgba(255,255,255,0.85)';
    for (let i=0;i<70;i++){ const sx=(i*173)%W, sy=(i*97)%300;
      if (Math.sin(S.t*2+i)>-0.4) ctx.fillRect(sx,sy,2,2); } }
  // Aurora ribbons once the bell has rung (or on clear nights near the peak).
  if (S.quest>=6||((d>=0.82||d<0.15)&&S.py<1000)) {
    for (let band=0;band<3;band++){
      ctx.strokeStyle=['rgba(64,224,160,0.35)','rgba(72,202,228,0.28)','rgba(199,125,255,0.22)'][band];
      ctx.lineWidth=26-band*6; ctx.beginPath();
      for (let x=0;x<=W;x+=40){ const y=70+band*36+Math.sin(x*0.006+S.t*0.7+band)*26;
        x?ctx.lineTo(x,y):ctx.moveTo(x,y); }
      ctx.stroke(); }
  }
  // Drifting cloud shadows.
  ctx.fillStyle='rgba(20,40,50,0.10)';
  for (let i=0;i<4;i++){ const cx=((S.t*14+i*430)%(W+500))-250;
    const cy=90+i*165+Math.sin(S.t*0.2+i)*24;
    ctx.beginPath(); ctx.ellipse(cx,cy,190,44,0,0,TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx+110,cy+16,130,34,0,0,TAU); ctx.fill(); }
}

function panel(x,y,w,h){ ctx.fillStyle='rgba(16,34,43,0.82)'; rr2(x,y,w,h,14); ctx.fill();
  ctx.strokeStyle='rgba(255,209,102,0.55)'; ctx.lineWidth=2; ctx.stroke(); }
function drawHUD() {
  // Hearts, coins, shards.
  panel(18,16,330,52);
  ctx.font='20px system-ui'; ctx.textAlign='left';
  let hearts=''; for (let i=0;i<S.maxHp;i++) hearts+=i<S.hp?'❤️':'🖤';
  ctx.fillText(hearts,30,51);
  ctx.fillStyle='#ffd166'; ctx.font='bold 19px system-ui';
  ctx.fillText('● '+S.coins,208,50);
  ctx.fillStyle='#ffe08a'; ctx.fillText('★ '+S.shards+'/'+SHARDS.length,268,50);
  // Quest tracker with distance to the objective.
  const q=QUESTS[S.quest], [tx,ty]=q.target();
  panel(18,80,392,108);
  ctx.fillStyle='#ffd166'; ctx.font='bold 19px system-ui';
  ctx.fillText('✦ '+q.title,34,108);
  ctx.fillStyle='#f1faee'; ctx.font='15px system-ui';
  wrapText(q.hint,34,132,360,19,3);
  const metres=Math.round(dist(S.px,S.py,tx,ty)/10);
  ctx.fillStyle='#a8dadc'; ctx.font='bold 15px system-ui';
  ctx.fillText('◆ objective '+metres+' m',34,182);
  // Objective arrow at the screen edge of your view direction.
  const ang=Math.atan2(ty-S.py,tx-S.px);
  ctx.save(); ctx.translate(120,222); ctx.rotate(ang);
  ctx.fillStyle='#ffd166'; ctx.beginPath();
  ctx.moveTo(20,0); ctx.lineTo(-12,-11); ctx.lineTo(-6,0); ctx.lineTo(-12,11);
  ctx.closePath(); ctx.fill(); ctx.restore();
  // Minimap.
  const mw=216,mh=156,mx=W-mw-18,my=16;
  panel(mx-6,my-6,mw+12,mh+34);
  ctx.save(); rr2(mx,my,mw,mh,10); ctx.clip();
  ctx.fillStyle='#7fb069'; ctx.fillRect(mx,my,mw,mh);
  ctx.fillStyle='#2a9d8f'; ctx.fillRect(mx,my,400/WORLD.w*mw,mh);
  ellipse(mx+LAKE.x/WORLD.w*mw,my+LAKE.y/WORLD.h*mh,LAKE.rx/WORLD.w*mw,LAKE.ry/WORLD.h*mh,'#2a9d8f');
  ctx.fillStyle='#e9c46a'; ctx.fillRect(mx+2620/WORLD.w*mw,my+1780/WORLD.h*mh,mw,mh);
  ctx.fillStyle='#eef4f6'; ctx.fillRect(mx+2580/WORLD.w*mw,my,mw,900/WORLD.h*mh);
  ctx.strokeStyle='#d9b98c'; ctx.lineWidth=2.5;
  for (const road of ROADS){ ctx.beginPath();
    road.forEach(([x,y],i)=>{ const px=mx+x/WORLD.w*mw, py=my+y/WORLD.h*mh;
      i?ctx.lineTo(px,py):ctx.moveTo(px,py); }); ctx.stroke(); }
  for (const p of PLACES) circle(mx+p.x/WORLD.w*mw,my+p.y/WORLD.h*mh,3,'#ffffff');
  const pulse=4+Math.sin(S.t*5)*1.6;
  circle(mx+tx/WORLD.w*mw,my+ty/WORLD.h*mh,pulse,'#ffd166');
  circle(mx+S.px/WORLD.w*mw,my+S.py/WORLD.h*mh,4.5,'#e63946');
  ctx.restore();
  ctx.fillStyle='#f1faee'; ctx.font='bold 13px system-ui'; ctx.textAlign='center';
  ctx.fillText('SALTWIND VALE · M atlas',mx+mw/2,my+mh+20);
  // Clock + mount status.
  panel(W-234,196,216,40);
  const hour=Math.floor(S.dayT*24), min=Math.floor((S.dayT*24%1)*60);
  ctx.fillStyle='#f1faee'; ctx.font='bold 16px system-ui'; ctx.textAlign='center';
  ctx.fillText((S.dayT>0.25&&S.dayT<0.75?'☀ ':'☾ ')+
    String(hour).padStart(2,'0')+':'+String(min).padStart(2,'0')+
    (S.mount==='horse'?' · 🐴 Biscuit':S.mount==='boat'?' · ⛵ Pickle':' · on foot'),
    W-126,222);
  // Zone banner, toast, interact prompt, controls.
  if (S.bannerT>0&&S.banner){ ctx.globalAlpha=clamp(S.bannerT,0,1);
    ctx.font='bold 40px Georgia, serif'; ctx.textAlign='center';
    ctx.fillStyle='rgba(16,34,43,0.55)';
    const w=ctx.measureText(S.banner).width+64;
    rr2(W/2-w/2,58,w,58,16); ctx.fill();
    ctx.fillStyle='#fefae0'; ctx.fillText(S.banner,W/2,99); ctx.globalAlpha=1; }
  if (S.toastT>0&&S.toast){ ctx.font='bold 18px system-ui'; ctx.textAlign='center';
    const w=ctx.measureText(S.toast).width+44;
    panel(W/2-w/2,H-118,w,42);
    ctx.fillStyle='#fefae0'; ctx.fillText(S.toast,W/2,H-91); }
  const it=S.mode==='play'?nearestInteract():null;
  if (it&&!S.dialog){ ctx.font='bold 18px system-ui'; ctx.textAlign='center';
    const w=ctx.measureText(it.label).width+40;
    panel(W/2-w/2,H-66,w,40);
    ctx.fillStyle='#ffd166'; ctx.fillText(it.label,W/2,H-40); }
  ctx.fillStyle='rgba(241,250,238,0.75)'; ctx.font='13px system-ui'; ctx.textAlign='left';
  ctx.fillText('WASD / hold mouse · Shift gallop · E use · F ride/sail · Space sword · M atlas · H help',18,H-14);
  if (S.dialog){ panel(190,H-196,900,118);
    ctx.fillStyle='#ffd166'; ctx.font='bold 20px system-ui'; ctx.textAlign='left';
    ctx.fillText(S.dialog.who,222,H-158);
    ctx.fillStyle='#f8f9fa'; ctx.font='18px system-ui';
    wrapText(S.dialog.text,222,H-128,836,25,3);
    ctx.fillStyle='#a8dadc'; ctx.font='14px system-ui'; ctx.textAlign='right';
    ctx.fillText('E / click to continue ▸',1060,H-92); }
  if (S.paused){ ctx.fillStyle='rgba(10,20,26,0.55)'; ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#fefae0'; ctx.font='bold 52px Georgia, serif'; ctx.textAlign='center';
    ctx.fillText('Paused',W/2,H/2); }
}
function wrapText(text,x,y,maxW,lh,maxLines) {
  const words=text.split(' '); let line='', lines=0;
  for (const word of words) {
    const test=line?line+' '+word:word;
    if (ctx.measureText(test).width>maxW&&line){ ctx.fillText(line,x,y+lines*lh);
      lines++; line=word; if (lines>=maxLines) return; }
    else line=test;
  }
  if (line&&lines<maxLines) ctx.fillText(line,x,y+lines*lh);
}

function drawAtlas() {
  ctx.fillStyle='rgba(10,22,28,0.72)'; ctx.fillRect(0,0,W,H);
  const mx=90,my=64,mw=W-180,mh=H-150;
  ctx.fillStyle='#e9dcc3'; rr2(mx-14,my-14,mw+28,mh+28,18); ctx.fill();
  ctx.save(); rr2(mx,my,mw,mh,12); ctx.clip();
  ctx.fillStyle='#8fbc6b'; ctx.fillRect(mx,my,mw,mh);
  ctx.fillStyle='#5d8a52'; ctx.fillRect(mx,my,1750/WORLD.w*mw,1050/WORLD.h*mh);
  ctx.fillStyle='#2a9d8f';
  ctx.beginPath(); ctx.moveTo(mx,my);
  for (let y=0;y<=WORLD.h;y+=120)
    ctx.lineTo(mx+(400+Math.sin(y*0.004)*55)/WORLD.w*mw,my+y/WORLD.h*mh);
  ctx.lineTo(mx,my+mh); ctx.closePath(); ctx.fill();
  ellipse(mx+LAKE.x/WORLD.w*mw,my+LAKE.y/WORLD.h*mh,LAKE.rx/WORLD.w*mw,LAKE.ry/WORLD.h*mh,'#2a9d8f');
  ellipse(mx+LAKE.x/WORLD.w*mw,my+LAKE.y/WORLD.h*mh,34,24,'#a7c957');
  ellipse(mx+OASIS.x/WORLD.w*mw,my+OASIS.y/WORLD.h*mh,OASIS.rx/WORLD.w*mw,OASIS.ry/WORLD.h*mh,'#48cae4');
  ctx.fillStyle='#e9c46a'; ctx.fillRect(mx+2620/WORLD.w*mw,my+1780/WORLD.h*mh,mw,mh);
  ctx.fillStyle='#eef4f6'; ctx.fillRect(mx+2580/WORLD.w*mw,my,mw,900/WORLD.h*mh);
  ctx.fillStyle='#9a8c7a'; ctx.fillRect(mx+1750/WORLD.w*mw,my,700/WORLD.w*mw,850/WORLD.h*mh);
  ctx.strokeStyle='#b08968'; ctx.lineWidth=5; ctx.lineCap='round';
  for (const road of ROADS){ ctx.beginPath();
    road.forEach(([x,y],i)=>{ const px=mx+x/WORLD.w*mw, py=my+y/WORLD.h*mh;
      i?ctx.lineTo(px,py):ctx.moveTo(px,py); }); ctx.stroke(); }
  // Trees and peaks as atlas glyphs.
  ctx.fillStyle='#2d6a4f'; ctx.font='15px system-ui'; ctx.textAlign='center';
  for (let i=0;i<TREES.length;i+=14){ const t=TREES[i];
    ctx.fillText('♣',mx+t.x/WORLD.w*mw,my+t.y/WORLD.h*mh); }
  ctx.font='30px system-ui'; ctx.fillText('▲',mx+3050/WORLD.w*mw,my+470/WORLD.h*mh);
  for (const p of PLACES) {
    const px=mx+p.x/WORLD.w*mw, py=my+p.y/WORLD.h*mh;
    ctx.font='19px system-ui'; ctx.fillText(p.icon,px,py-8);
    ctx.font='bold 14px Georgia, serif'; ctx.fillStyle='#264653';
    ctx.fillText(p.name,px,py+(p.id==='island'?34:p.id==='lake'?-26:16)); ctx.fillStyle='#2d6a4f';
  }
  const [tx,ty]=QUESTS[S.quest].target();
  circle(mx+tx/WORLD.w*mw,my+ty/WORLD.h*mh,9+Math.sin(S.t*5)*2,'rgba(255,209,102,0.65)');
  ctx.fillStyle='#bc6c25'; ctx.font='bold 22px system-ui';
  ctx.fillText('◆',mx+tx/WORLD.w*mw,my+ty/WORLD.h*mh+7);
  circle(mx+S.px/WORLD.w*mw,my+S.py/WORLD.h*mh,7,'#e63946');
  ctx.fillStyle='#ffffff'; ctx.font='bold 13px system-ui';
  ctx.fillText('YOU',mx+S.px/WORLD.w*mw,my+S.py/WORLD.h*mh-12);
  ctx.restore();
  ctx.fillStyle='#fefae0'; ctx.font='bold 30px Georgia, serif'; ctx.textAlign='center';
  ctx.fillText('✦ Atlas of Saltwind Vale ✦',W/2,44);
  ctx.font='16px system-ui'; ctx.fillStyle='#fefae0';
  ctx.fillText('◆ objective · roads join every landmark · M or Esc to close',W/2,H-24);
}
function drawTitle() {
  // The living valley behind the title: harbour at golden hour.
  S.camX=760; S.camY=1960; drawWorld();
  const g=ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'rgba(16,34,43,0.25)'); g.addColorStop(1,'rgba(16,34,43,0.72)');
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  ctx.textAlign='center';
  ctx.fillStyle='#ffd166'; ctx.font='bold 24px Georgia, serif';
  ctx.fillText('✦  AN  OPEN-WORLD  ADVENTURE  ✦',W/2,118);
  ctx.font='bold 96px Georgia, serif';
  ctx.fillStyle='rgba(0,0,0,0.35)'; ctx.fillText('Saltwind Vale',W/2+4,214);
  ctx.fillStyle='#fefae0'; ctx.fillText('Saltwind Vale',W/2,210);
  ctx.font='21px system-ui'; ctx.fillStyle='#f1faee';
  ctx.fillText('One valley, six quests: walk the roads, ride Biscuit the horse,',W/2,258);
  ctx.fillText('sail Pickle across Mirror Lake, and light the aurora again.',W/2,288);
  const pulse=1+Math.sin(S.t*3.4)*0.03;
  ctx.save(); ctx.translate(W/2,392); ctx.scale(pulse,pulse);
  ctx.fillStyle='#e63946'; rr2(-170,-34,340,68,34); ctx.fill();
  ctx.strokeStyle='#ffd166'; ctx.lineWidth=3; ctx.stroke();
  ctx.fillStyle='#ffffff'; ctx.font='bold 27px system-ui';
  ctx.fillText('▶  Begin the journey',0,9); ctx.restore();
  panel(290,462,700,196);
  ctx.fillStyle='#ffd166'; ctx.font='bold 18px system-ui';
  ctx.fillText('HOW TO PLAY',W/2,494);
  ctx.fillStyle='#f1faee'; ctx.font='17px system-ui';
  const lines=[
    'WASD / arrows — walk, ride and sail      Shift — run / gallop',
    'E — talk, light beacons, open chests      F — mount horse / board boat',
    'Space or click — swing your sword      Hold mouse — move toward pointer',
    'M — atlas of the vale      H — help      P — pause      N — mute',
  ];
  lines.forEach((l,i)=>ctx.fillText(l,W/2,528+i*30));
}
function drawHelp() {
  drawWorld(); drawHUD();
  ctx.fillStyle='rgba(10,22,28,0.66)'; ctx.fillRect(0,0,W,H);
  panel(300,120,680,470);
  ctx.textAlign='center'; ctx.fillStyle='#ffd166';
  ctx.font='bold 34px Georgia, serif'; ctx.fillText('Traveller\u2019s Handbook',W/2,178);
  ctx.fillStyle='#f1faee'; ctx.font='18px system-ui';
  const lines=[
    'Follow the golden ◆ — the quest tracker (top left) always',
    'names your next objective and its distance.',
    '',
    'On foot you can cross the whole vale by road and bridge.',
    'Biscuit the horse (east of Gullhaven) is faster on land;',
    'Pickle the skiff (Mirror Lake west shore) sails to Shrine Isle.',
    'Press F beside either to mount, F again to step off.',
    '',
    'Slimes guard the ruins and dunes — Space or click to swing.',
    'Herbs and the Shrine Isle shrine restore hearts.',
    'Star shards (20) and chests (4) reward explorers.',
    '',
    'Press H or Esc to return.',
  ];
  lines.forEach((l,i)=>ctx.fillText(l,W/2,224+i*27));
}
function drawWin() {
  S.dayT=0.9; drawWorld();
  ctx.fillStyle='rgba(10,22,50,0.45)'; ctx.fillRect(0,0,W,H);
  ctx.textAlign='center';
  ctx.fillStyle='#ffd166'; ctx.font='bold 26px Georgia, serif';
  ctx.fillText('✦  THE  AURORA  BURNS  AGAIN  ✦',W/2,170);
  ctx.font='bold 72px Georgia, serif'; ctx.fillStyle='#fefae0';
  ctx.fillText('Keeper of Saltwind Vale',W/2,248);
  const mins=Math.floor((S.finishedAt-S.started)/60);
  const secs=Math.floor((S.finishedAt-S.started)%60);
  ctx.font='21px system-ui'; ctx.fillStyle='#f1faee';
  ctx.fillText('Three beacons lit, three tide crystals carried, one bell rung.',W/2,306);
  ctx.fillText('Journey time '+mins+':'+String(secs).padStart(2,'0')+
    ' · ★ '+S.shards+'/'+SHARDS.length+' shards · ● '+S.coins+
    ' coins · slimes splatted '+S.slain,W/2,344);
  ctx.fillStyle='#e63946'; rr2(W/2-230,404,460,64,32); ctx.fill();
  ctx.strokeStyle='#ffd166'; ctx.lineWidth=3; ctx.stroke();
  ctx.fillStyle='#ffffff'; ctx.font='bold 24px system-ui';
  ctx.fillText('▶  Keep exploring the vale',W/2,445);
  ctx.font='16px system-ui'; ctx.fillStyle='#a8dadc';
  ctx.fillText('Free roam: hunt the remaining shards and chests, or press R for a new journey.',W/2,510);
}
function render() {
  ctx.clearRect(0,0,W,H);
  if (S.mode==='title') drawTitle();
  else if (S.mode==='map') { drawWorld(); drawAtlas(); }
  else if (S.mode==='help') drawHelp();
  else if (S.mode==='win') drawWin();
  else { drawWorld(); drawHUD(); }
}

// -------------------------------------------------------------------- input
function startGame() {
  audio();
  S.mode='play'; S.started=S.t; S.zone='';
  say('Mira the Harbourmaster','Ah, a traveller with sturdy boots. Come and speak with me, ' +
    'just north of the docks — the vale has work for you.');
}
function resetGame() {
  S.px=760; S.py=2010; S.hp=S.maxHp; S.coins=12; S.shards=0; S.herbs=0;
  S.mount=null; S.quest=0; S.qcount=0; S.slain=0; S.dialog=null; S.dayT=0.32;
  HORSE.x=820; HORSE.y=2035; BOAT.x=2125; BOAT.y=1495;
  for (const a of [SHARDS,HERBS,PETALS,CRYSTALS]) for (const i of a) i.got=false;
  for (const c of CHESTS) c.opened=false;
  for (const b of BEACONS) b.lit=false;
  spawnSlimes(); startGame();
}
window.addEventListener('keydown', e => {
  const k=e.key.toLowerCase();
  if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)) e.preventDefault();
  keys[k===' '?'space':k]=true;
  if (S.mode==='title'&&(k==='enter'||k===' ')){ startGame(); return; }
  if (S.mode==='win'&&(k==='enter'||k===' ')){ S.mode='play'; S.dayT=0.32; return; }
  if (k==='r'&&(S.mode==='win')){ resetGame(); return; }
  if (k==='m'&&S.mode==='play'){ S.mode='map'; return; }
  if (k==='m'&&S.mode==='map'){ S.mode='play'; return; }
  if (k==='h'&&S.mode==='play'){ S.mode='help'; return; }
  if ((k==='h'||k==='escape')&&(S.mode==='help'||S.mode==='map')){ S.mode='play'; return; }
  if (S.mode!=='play') return;
  if (k==='p') S.paused=!S.paused;
  if (k==='n'){ S.muted=!S.muted; toast(S.muted?'Sound off':'Sound on'); }
  if (S.paused) return;
  if (k==='e'){ if (S.dialog) S.dialog=null; else interact(); }
  if (k==='f'&&!S.dialog) toggleMount();
  if (k===' '&&!S.dialog) swing();
});
window.addEventListener('keyup', e => {
  const k=e.key.toLowerCase(); keys[k===' '?'space':k]=false;
});
function canvasPos(e){ const r=cv.getBoundingClientRect();
  return { x:(e.clientX-r.left)*W/r.width, y:(e.clientY-r.top)*H/r.height }; }
cv.addEventListener('mousemove', e => { const p=canvasPos(e); mouse.x=p.x; mouse.y=p.y; });
cv.addEventListener('mousedown', e => {
  const p=canvasPos(e); mouse.x=p.x; mouse.y=p.y; audio();
  if (S.mode==='title'){ startGame(); return; }
  if (S.mode==='win'){ S.mode='play'; S.dayT=0.32; return; }
  if (S.mode==='map'||S.mode==='help'){ S.mode='play'; return; }
  if (S.dialog){ S.dialog=null; return; }
  mouse.down=true;
  // A quick click swings; holding steers you toward the pointer.
  if (dist(p.x,p.y,W/2,H/2)>90) swing();
});
window.addEventListener('mouseup', ()=>{ mouse.down=false; });

// Screenshot / smoke-test staging (?shot=town|ride|sail|atlas, ?auto=1).
const params=new URLSearchParams(location.search);
function stage(name) {
  S.mode='play'; S.started=0; S.dialog=null; S.bannerT=0;
  if (name==='town'){ S.px=665; S.py=2065; S.camX=730; S.camY=1975; S.quest=0;
    S.dayT=0.36; }
  if (name==='ride'){ S.quest=3; S.qcount=1; BEACONS[0].lit=true;
    S.mount='horse'; S.px=1345; S.py=1435; HORSE.x=S.px; HORSE.y=S.py;
    S.dir=1; S.step=2.2; S.camX=1430; S.camY=1400; S.dayT=0.42; S.shards=4; }
  if (name==='sail'){ S.quest=4; S.qcount=1; CRYSTALS[0].got=true;
    BEACONS.forEach(b=>b.lit=true);
    S.mount='boat'; S.px=2280; S.py=1440; BOAT.x=S.px; BOAT.y=S.py;
    BOAT.angle=-0.25; S.camX=2380; S.camY=1400; S.dayT=0.68; S.shards=9; }
  if (name==='atlas'){ S.quest=3; BEACONS[0].lit=true;
    S.px=1560; S.py=1500; S.camX=S.px; S.camY=S.py; S.mode='map'; S.dayT=0.4; }
  S.bannerT=0;
  S.zone = name==='town' ? 'Gullhaven Harbour' : name==='ride' ? 'Millbrook Village' :
           name==='sail' ? 'Mirror Lake' : 'Millbrook Village';
}
if (params.get('shot')) stage(params.get('shot'));
if (params.get('auto')) { stage('town'); S.dialog=null; }
window.__valeState=S;
window.__vale={ stage, interact, toggleMount, swing, nearestInteract, QUESTS, BEACONS };

let last=performance.now();
function frame(now) {
  const dt=clamp((now-last)/1000,0,0.05); last=now;
  if (S.mode==='play'&&!S.paused) update(dt);
  else { S.t+=dt; if (S.mode==='title') S.dayT=0.66; }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
