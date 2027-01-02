import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createServer } from 'vite';

const server = await createServer({ configFile:false, server:{middlewareMode:true,hmr:false,watch:null}, optimizeDeps:{noDiscovery:true} });
const load = path => server.ssrLoadModule('/src/'+path+'.ts');
const {gameStore:store, createCreatureInstance:mon} = await load('state/gameStore');
const {createFieldBattle} = await load('battle/fieldBattle');
const {createWildBattleContext:wild,createTrainerBattleContext:trainer} = await load('systems/encounters');
const {WORLD_LAYOUT:map} = await load('data/worldLayout');
const {CREATURE_LIST,STARTER_IDS,getEvolutionFamily:family,getFormAtLevel:formAt,isRareFamily:isRare,isPartnerFamily:isPartner,FIRST_STARTER_IDS,getRivalStarterId:rivalOf} = await load('data/creatures');
const {encountersFor,habitat} = await load('systems/fieldGuide');
const {techniques} = await load('battle/fieldRules');
const {treeOf} = await load('systems/skills');
const {SKILL_CARDS} = await load('data/skills');
const originalRandom = Math.random;
after(async()=>{Math.random=originalRandom;await server.close()});
const noop=()=>{};
let saved;
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>saved,setItem:(_,v)=>{saved=v}}});
globalThis.window={addEventListener:noop};
function reset(n=1) {
  Math.random=()=>.65;
  store.resetNewGame();
  store.chooseStarter('emberkit');
  for(const id of ['aquashell','sproutling','acornip','sparkmouse','pebblor'].slice(0,n-1)) store.addCreature(mon(id,6));
  return store.getState();
}

/** Opponents that fall at the first hit: one point, no way to win any back, and no card that lets them get up again. */
function oneHitLeft(party) {
  for(const m of party){
    m.maxHp=m.currentHp=1;
    if(m.skills)m.skills.picks=m.skills.picks.map(id=>SKILL_CARDS[id]?.always?.phoenix?null:id);
  }
}

// Exercise the real simulation, with deterministic time, a flat field and silent graphics.
function fight(ctx) {
  let view, send, result;
  const cards=[];
  const scene=new THREE.Scene();
  const field={focus:null,spread:0,player:new THREE.Vector3(),free:()=>true,takeLead:()=>null,takeWild:()=>null,getThrowOrigin:()=>new THREE.Vector3(),getNpcPos:()=>null,facePlayerToward:noop};
  const models={
    createCreatureModel:()=>({group:new THREE.Group(),setAnim:noop,update:noop,triggerAttack:noop,triggerHit:noop,setGlowWhite:noop,dispose:noop}),
    createCaptureOrbModel:()=>new THREE.Group(),
    BattleVfxManager:class {update(){} clear(){} spawnMoveVfx(){} spawnCatchSparkles(){} spawnHitBurst(){} spawnEvolutionSparkles(){} spawnEvolutionCharge(){} spawnEvolutionBurst(){} spawnCharge(){} spawnTypeImpact(){} spawnSignature(){}},
  };
  const battle=createFieldBattle({scene,field},models,{playSfx:noop,playMusic:noop},null,(_,command)=>{
    send=command;return {render:v=>{view=v},hide:noop,damage:noop,evolveCard:c=>cards.push(c)};
  });
  store.setMode('battle');
  const done=battle.start(ctx).then(r=>{result=r});
  // Let the opening orb throws land before the test starts issuing commands.
  for(let i=0;i<24;i++)battle.update(.05,i*.05);
  return {scene,get v(){return view},send,field,done,cards,get result(){return result},
    // Plays out the end of a battle, pressing "continue" on every evolution card.
    async finish(){for(let i=0;i<200&&!result;i++){this.advance(.5);send('confirm');await Promise.resolve()}await done},
    advance(seconds){for(let i=0;i<Math.round(seconds*20);i++)battle.update(.05,i*.05)}};
}

test('six partners, one manual, independent cooldowns, pause and recall',()=>{
  reset(6);
  const b=fight(wild('granitox',40));
  b.advance(.5);
  assert.deepEqual(b.v.remaining.slice(0,2),[0,0]);
  b.send('move:0');b.advance(.1);
  assert.ok(b.v.remaining[0]>0);
  b.send('all');b.advance(1.2);assert.equal(b.v.active.length,6);
  let remaining=b.v.remaining[0];
  assert.ok(remaining>0);
  b.send('next');assert.equal(b.v.selected.speciesId,'aquashell');
  b.send('party:0');assert.equal(b.v.remaining[0],remaining);
  b.send('pause');b.advance(3);assert.equal(b.v.remaining[0],remaining);
  b.send('pause');b.send('recall');assert.equal(b.v.active.length,5);
  b.send('party:0');b.advance(.6);remaining-=.6;
  assert.ok(Math.abs(b.v.remaining[0]-remaining)<1e-6);
  b.advance(1.8);
  assert.ok(b.v.enemy.currentHp<b.v.enemy.maxHp);
  // Auto partners keep using techniques on their own cooldowns.
  let used=false;
  for(let i=0;i<40&&!used;i++){
    b.advance(.05);
    for(let k=0;k<b.v.active.length;k++){b.send('next');if(b.v.selected.speciesId!=='emberkit'&&b.v.remaining.some(t=>t>0))used=true;}
  }
  assert.ok(used);
});

test('manual lead waits for a command, wild escape releases camera',async()=>{
  reset();const b=fight(wild('acornip',2));b.advance(3.6);
  assert.equal(b.v.enemy.currentHp,b.v.enemy.maxHp);
  assert.ok(b.v.selected.currentHp<b.v.selected.maxHp);
  b.send('item:potion');assert.equal(b.v.selected.currentHp,b.v.selected.maxHp);
  b.send('run');b.advance(2);await b.done;
  assert.equal(b.result.outcome,'run');assert.equal(b.field.focus,null);
});

test('capture with full party goes to storage and preserves the pre-fight save',async()=>{
  const st=reset(6),before=saved;
  const b=fight(wild('mossbug',2));Math.random=()=>0;
  b.send('item:capture-orb');b.advance(5);await b.done;
  assert.equal(b.result.outcome,'caught');assert.equal(st.storage.length,1);
  assert.equal(st.inventory['capture-orb'],5);assert.equal(saved,before);
  store.setMode('party');
  assert.ok(store.moveBetweenTeams(0,0));assert.ok(store.load());
  assert.equal(store.getState().party[0].speciesId,'mossbug');
  assert.equal(store.getState().storage[0].speciesId,'emberkit');
});

test('a trainer cannot be caught or fled from, all opponents and gym rewards resolve once',async()=>{
  const st=reset(6);
  const ctx=trainer(map.npcs.find(n=>n.role==='gym-leader'));
  oneHitLeft(ctx.enemyParty);
  const b=fight(ctx);
  b.send('item:super-orb');b.send('run');b.send('all');
  b.advance(40);await b.finish();
  assert.equal(b.result.outcome,'win');assert.equal(st.inventory['super-orb'],1);
  assert.equal(st.coins,1500);assert.deepEqual(st.badges,['Stone Crest']);
  assert.ok(ctx.enemyParty.every(m=>!m.currentHp));
});

test('fainted lead hands command to a reserve, then defeat ends the encounter',async()=>{
  const st=reset(2);st.party.forEach(m=>m.currentHp=1);
  const b=fight(wild('granitox',30));b.advance(5);
  assert.equal(b.v.selected.speciesId,'aquashell');
  b.advance(12);await b.done;assert.equal(b.result.outcome,'lose');
});

test('multiple eligible partners evolve on the field',async()=>{
  const st=reset(2);st.party.forEach(m=>m.level=12);
  const b=fight(wild('acornip',2));b.send('run');await b.finish();
  assert.deepEqual(st.party.map(m=>m.speciesId),['pyrodrake','tidaltort']);
  assert.deepEqual(b.cards.map(c=>c.toName),['Pyrodrake','Tidejaw']);
  assert.ok(b.cards[0].stats.every(row=>row.after>row.before));
});

test('three-stage families: the final form arrives at its level with its own move',async()=>{
  const st=reset(1);const lead=st.party[0];
  assert.deepEqual(family('emberkit').map(sp=>sp.id),['emberkit','pyrodrake','solardrake','solarwyrm','sunsovereign']);
  assert.equal(formAt('emberkit',9),'emberkit');
  assert.equal(formAt('emberkit',27),'solardrake');
  // A partner that is long overdue climbs both stages, one ceremony after the other
  delete lead.skills; // as in a save from before the skill trees: it still learns the classic moves
  lead.level=24;
  let b=fight(wild('acornip',2));b.send('run');await b.finish();
  assert.equal(lead.speciesId,'solardrake');
  assert.deepEqual(b.cards.map(c=>c.toName),['Pyrodrake','Solardrake']);
  assert.ok(lead.moves.some(m=>m.moveId==='sunfall'));
  assert.equal(b.cards[1].next,'One more form awaits at level 36');
  assert.ok(st.caughtSpecies.includes('solardrake'));
  // Nothing left to evolve: the next battle ends without a ceremony
  b=fight(wild('acornip',2));b.send('run');await b.finish();
  assert.equal(b.cards.length,0);
});

test('learning a fifth move replaces the weakest one, never the newest',()=>{
  reset(1);const m=mon('emberkit',9);delete m.skills;
  assert.deepEqual(m.moves.map(x=>x.moveId),['scratch','growl','ember','quick-attack']);
  store.getState().party=[m];
  store.grantXp(m,m.nextLevelXp);
  assert.equal(m.level,10);
  assert.deepEqual(m.moves.map(x=>x.moveId),['scratch','flame-burst','ember','quick-attack']);
});

test('every species is reachable and has four techniques',()=>{
  for(const initial of [...STARTER_IDS,...FIRST_STARTER_IDS]){
    const ids=new Set([initial]);
    for(const patch of map.grassPatches){
      assert.deepEqual(encountersFor(patch),patch.encounters);
      for(const e of encountersFor(patch,undefined,initial))ids.add(e.speciesId);
    }
    for(const n of map.npcs)if(n.role==='legend')ids.add('nimbuluma');
    for(const sp of CREATURE_LIST)if(ids.has(sp.id)&&sp.evolvesTo)ids.add(sp.evolvesTo);
    assert.deepEqual(CREATURE_LIST.filter(sp=>!ids.has(sp.id)).map(sp=>sp.id),[]);
  }
  // a family with a skill tree starts with two and gets the others from its picks
  for(const sp of CREATURE_LIST){const n=new Set(techniques(mon(sp.id,2)).map(m=>m.id)).size;assert.ok(n===4||(treeOf(sp.id)&&n>=2),sp.id);}
});

test('every catchable creature belongs to a family of five stages, each stage stronger and later than the last',()=>{
  for(const sp of CREATURE_LIST){
    if(sp.id==='nimbuluma'){assert.equal(family(sp.id).length,1);continue;}
    const f=family(sp.id);
    assert.ok(f.length===5,sp.id+' has '+f.length+' stages');
    const total=(x)=>x.baseStats.hp+x.baseStats.atk+x.baseStats.def+x.baseStats.spd;
    for(let i=1;i<f.length;i++){
      assert.ok(total(f[i-1])<total(f[i]),f[i].id+' stats');
      if(i>1)assert.ok(f[i-2].evolveLevel<f[i-1].evolveLevel,f[i].id+' levels');
      // from the third stage on, every stage learns something at the level it arrives
      if(i>=2)assert.ok(f[i].learnset.some(l=>l.level===f[i-1].evolveLevel),f[i].id+' arrival move');
    }
    assert.equal(f.at(-1).evolvesTo,undefined);
    assert.ok(f.at(-1).evolveLevel===undefined||f.at(-1).evolveLevel<=50);
  }
  assert.equal(new Set(CREATURE_LIST.map(sp=>sp.dexNumber)).size,CREATURE_LIST.length);
  // the starter families already reach five stages
  for(const id of [...STARTER_IDS,...FIRST_STARTER_IDS])assert.equal(family(id).length,5,id);
});

test('direct control: steering moves the selected partner, dodge dash bursts and refunds a wind-up',()=>{
  reset();const b=fight(wild('acornip',2));b.advance(.5);
  // Steering: the partner under control follows the movement input, and stands still without it.
  b.field.moveInput={x:1,z:0};
  const before=b.v.tags.find(t=>t.role==='you').pos.x;
  b.advance(.5);
  const after=b.v.tags.find(t=>t.role==='you').pos.x;
  assert.ok(after-before>1.5,'partner should run with the input');
  b.field.moveInput={x:0,z:0};b.advance(.2);
  assert.ok(Math.abs(b.v.tags.find(t=>t.role==='you').pos.x-after)<1e-6);
  // Dodge dash: a burst of speed with a cooldown, and it refunds a wind-up it interrupts.
  let dash=true;b.field.takeDash=()=>{const d=dash;dash=false;return d};
  b.field.moveInput={x:0,z:1};
  const z0=b.v.tags.find(t=>t.role==='you').pos.z;
  b.advance(.25);
  assert.ok(b.v.tags.find(t=>t.role==='you').pos.z-z0>2.4,'dash should cover ground fast');
  assert.ok(b.v.dash>0&&b.v.dash<=1);
  b.field.moveInput={x:0,z:0};b.advance(1.2);assert.equal(b.v.dash,0);
  const ranged=b.v.moves.findIndex(m=>m.power>0&&m.vfx!=='tackle');
  b.send('move:'+ranged);b.advance(.05);assert.ok(b.v.remaining[ranged]>0);
  dash=true;b.advance(.05);assert.equal(b.v.remaining[ranged],0);
});

test('storage cannot remove the last healthy partner',()=>{
  const st=reset(2);store.setMode('party');st.party[1].currentHp=0;
  assert.equal(store.moveBetweenTeams(0,null),false);
  assert.equal(store.moveBetweenTeams(1,null),true);
  assert.equal(store.moveBetweenTeams(0,0),false);
  assert.equal(store.moveBetweenTeams(null,0),true);
});

test('signature move: the meter fills from landed hits, then the finisher lands and empties it',()=>{
  reset();const ctx=wild('pebblor',2);
  ctx.enemyParty[0].maxHp=ctx.enemyParty[0].currentHp=5000;
  const b=fight(ctx);b.advance(.5);
  assert.equal(b.v.burst,0);
  b.send('burst');b.advance(.2);assert.equal(b.v.burst,0);assert.ok(!b.v.locked);
  for(let i=0;i<80&&b.v.burst<1;i++){b.send('move:'+(i%2));b.advance(.5);}
  assert.equal(b.v.burst,1);
  const hp=b.v.enemy.currentHp;
  b.send('burst');b.advance(.1);
  assert.ok(b.v.locked);assert.equal(b.v.burst,0);
  assert.equal(b.v.enemy.currentHp,hp);
  b.advance(2.6);
  assert.ok(b.v.enemy.currentHp<hp);assert.ok(!b.v.locked);
});

test('the west road opens only once the story is finished, and every new place can be walked to',async()=>{
  const terrain=await load('world/terrain');
  const crests=['Stone Crest','Tide Crest','Ember Crest'];
  terrain.setHeldCrests(terrain.gateTokens({badges:crests,storyComplete:false}));
  assert.equal(terrain.isWithinWalkableZones(69,-137),false);
  assert.equal(terrain.isWithinWalkableZones(80,-126),true); // the crest gate to the summit is not affected
  terrain.setHeldCrests(terrain.gateTokens({badges:crests,storyComplete:true}));
  assert.equal(terrain.isWithinWalkableZones(69,-137),true);
  // flood fill from the summit, stepping like a player around every static collider and standing person
  const boxes=terrain.buildStaticAabbColliders();
  const people=map.npcs.map(n=>({id:n.id,x:n.x,z:n.z,radius:.55}));
  const step=.4,key=(x,z)=>Math.round(x/step)+','+Math.round(z/step);
  const seen=new Set([key(82,-135)]),queue=[[82,-135]];
  while(queue.length){
    const [x,z]=queue.pop();
    for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
      const nx=x+dx,nz=z+dz,k=key(nx,nz);
      if(seen.has(k)||!terrain.isPositionFree(nx,nz,.42,boxes,people))continue;
      seen.add(k);queue.push([nx,nz]);
    }
  }
  const near=(x,z,r)=>{for(let a=0;a<6.3;a+=.3)for(let d=.9;d<=r;d+=.3)if(seen.has(key(x+Math.cos(a)*d,z+Math.sin(a)*d)))return true;return false;};
  const zones=['starfall-plateau','crown-arena'];
  const spots=[...map.npcs.filter(n=>zones.includes(n.zone)),...map.signs.filter(s=>/starfall|arena/.test(s.id)),...map.grassPatches.filter(p=>zones.includes(p.zone))];
  assert.ok(spots.length>=18);
  for(const s of spots)assert.ok(near(s.x,s.z,2.2),s.id+' cannot be reached');
  for(const p of map.grassPatches.filter(p=>p.zone==='starfall-plateau'))for(const e of p.encounters)assert.ok(e.minLevel>=26&&e.maxLevel<=36,p.id);
  terrain.setHeldCrests([]);
});

test("Champions' Cup: five rounds of final forms in order, and a win starts a stronger season",async()=>{
  const cup=await load('data/cup');
  reset();
  const rounds=cup.CUP_ROUND_IDS.map(id=>map.npcs.find(n=>n.id===id));
  assert.equal(rounds.filter(Boolean).length,5);
  rounds.forEach((npc,i)=>{
    assert.equal(npc.requiresDefeated,i?cup.CUP_ROUND_IDS[i-1]:undefined);
    assert.ok(!npc.sightRange);
    // every creature is fully grown for its level (no evolution it should already have gone through)
    for(const spec of npc.party)if(spec.speciesId!=='RIVAL_STARTER')assert.equal(formAt(spec.speciesId,spec.level),spec.speciesId,spec.speciesId);
    if(i)assert.ok(Math.min(...npc.party.map(p=>p.level))>=Math.min(...rounds[i-1].party.map(p=>p.level)),npc.id);
  });
  assert.equal(rounds[4].party.length,6);
  const levels=ctx=>ctx.enemyParty.map(m=>m.level);
  const first=trainer(rounds[0]);
  assert.deepEqual(levels(first),rounds[0].party.map(p=>p.level));
  const kai=trainer(rounds[3]);
  const ace=kai.enemyParty.at(-1);
  assert.equal(formAt(ace.speciesId,ace.level),ace.speciesId);
  assert.ok(family(ace.speciesId).indexOf(CREATURE_LIST.find(sp=>sp.id===ace.speciesId))>=2);
  assert.equal(cup.cupRound([]),0);
  assert.equal(cup.cupRound(['cup-tessa','cup-nilo']),2);
  for(const id of cup.CUP_ROUND_IDS)store.markTrainerDefeated(id);
  const seeds=store.getState().inventory['super-orb']??0;
  store.winCup(cup.CUP_ROUND_IDS,{'super-orb':5,'super-potion':5});
  const st=store.getState();
  assert.equal(st.cupWins,1);
  assert.equal(st.inventory['super-orb'],seeds+5);
  assert.equal(st.defeatedTrainers.some(id=>cup.isCupOpponent(id)),false);
  assert.deepEqual(levels(trainer(rounds[0])),rounds[0].party.map(p=>p.level+2));
  assert.equal(cup.cupLevelBonus(40),10);
  assert.equal(JSON.parse(saved).cupWins,1);
});

test('street lamps stand clear of buildings, people and signs, and block nobody',async()=>{
  const terrain=await load('world/terrain');
  const {LAMP_POSTS:posts,LAMP_POST_HALF:half}=await load('data/lamps');
  assert.ok(posts.length>=20);
  terrain.setHeldCrests(terrain.gateTokens({badges:['Stone Crest','Tide Crest','Ember Crest'],storyComplete:true}));
  const boxes=terrain.buildStaticAabbColliders();
  const own=b=>b.w===half*2&&posts.some(([x,z])=>x===b.x&&z===b.z);
  const others=boxes.filter(b=>!own(b));
  assert.equal(boxes.length-others.length,posts.length);
  for(const [x,z] of posts){
    const at=x+','+z;
    assert.ok(terrain.isPositionFree(x,z,.5,others,[]),'lamp '+at+' touches a wall or stands off the map');
    for(const s of [...map.npcs,...map.signs])assert.ok(Math.hypot(s.x-x,s.z-z)>1.3,'lamp '+at+' crowds '+s.id);
    for(const p of map.grassPatches)assert.ok(Math.abs(p.x-x)>p.w/2||Math.abs(p.z-z)>p.d/2,'lamp '+at+' stands in '+p.id);
  }
  // with the lamps in place a player can still walk up to every person and sign in the valley
  const people=map.npcs.map(n=>({id:n.id,x:n.x,z:n.z,radius:.55}));
  const step=.4,key=(x,z)=>Math.round(x/step)+','+Math.round(z/step);
  const seen=new Set([key(0,12)]),queue=[[0,12]];
  while(queue.length){
    const [x,z]=queue.pop();
    for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
      const nx=x+dx,nz=z+dz,k=key(nx,nz);
      if(seen.has(k)||!terrain.isPositionFree(nx,nz,.42,boxes,people))continue;
      seen.add(k);queue.push([nx,nz]);
    }
  }
  const near=(x,z,r)=>{for(let a=0;a<6.3;a+=.3)for(let d=.9;d<=r;d+=.3)if(seen.has(key(x+Math.cos(a)*d,z+Math.sin(a)*d)))return true;return false;};
  // (Frostveil Isle is across the sea, reached by ferry, and the desert by caravan: their own tests walk them)
  for(const s of [...map.npcs,...map.signs].filter(s=>s.z<300&&s.z>-330&&Math.abs(s.x)<300))assert.ok(near(s.x,s.z,2.8),s.id+' cannot be reached'); // 2.9 is the talk range
  terrain.setHeldCrests([]);
});

test('the sky runs a full day without a jump: bright noon, starry midnight, lamps only in the dark',async()=>{
  const {createAtmosphere,isNightHour,DAY_SECONDS}=await load('world/atmosphere');
  const sky=createAtmosphere(12);
  sky.setWeather('clear',true);
  sky.update(0,'starter-town');
  assert.equal(sky.state.lamps,0);assert.equal(sky.state.stars,0);assert.ok(sky.state.sunIntensity>1.2);
  const fields=['fogColor','zenith','horizon','sunColor','hemiSky'];
  let last=fields.map(f=>sky.state[f].clone()),lastLight=sky.state.sunIntensity,minLight=9;
  const dt=DAY_SECONDS/24/60; // one game minute
  for(let i=0;i<24*60;i++){
    sky.update(dt,'starter-town');
    const s=sky.state;
    fields.forEach((f,k)=>{const c=s[f],p=last[k];assert.ok(Math.abs(c.r-p.r)+Math.abs(c.g-p.g)+Math.abs(c.b-p.b)<.05,f+' jumps at '+s.hour.toFixed(2));p.copy(c)});
    assert.ok(Math.abs(s.sunIntensity-lastLight)<.12,'light jumps at '+s.hour.toFixed(2));lastLight=s.sunIntensity;
    assert.ok(s.lightDir.y>=.3&&s.exposure>.9&&s.exposure<1.2);
    assert.ok(s.hemiIntensity>=.38,'the valley must stay readable at '+s.hour.toFixed(2));
    if(isNightHour(s.hour)){assert.ok(s.lamps>.5,'lamps off at '+s.hour.toFixed(2));minLight=Math.min(minLight,s.sunIntensity)}
    if(s.hour>9&&s.hour<16)assert.equal(s.lamps,0);
  }
  assert.ok(Math.abs(sky.state.hour-12)<.01);
  assert.ok(minLight>.3,'moonlight is too weak');
  sky.setHour(0);sky.update(0,'starter-town');
  assert.ok(sky.state.stars>.99&&sky.state.moonGlow>.5);
  // weather: a forced storm darkens the day, lights the lamps and rains in town, snows on the heights, and the ember country stays dry
  sky.setHour(13);sky.setWeather('storm',true);sky.update(.1,'starter-town');
  assert.equal(sky.state.precipitation,'rain');assert.ok(sky.state.fall>.9&&sky.state.lamps>.5&&sky.state.sunIntensity<.7);
  sky.update(.1,'cloud-summit');assert.equal(sky.state.precipitation,'snow');
  sky.update(.1,'ember-pass');
  assert.equal(sky.state.precipitation,'none');assert.equal(sky.state.fall,0);
});

test('night and rain change who lives in the tall grass',async()=>{
  const {encountersFor,isNocturnal,habitat}=await load('systems/fieldGuide');
  const share=(list,pick)=>list.filter(pick).reduce((n,e)=>n+e.weight,0)/list.reduce((n,e)=>n+e.weight,0);
  const species=id=>CREATURE_LIST.find(c=>c.id===id);
  for(const patch of map.grassPatches){
    assert.deepEqual(encountersFor(patch,{}),patch.encounters);
    const night=encountersFor(patch,{night:true}),noct=e=>isNocturnal(e.speciesId);
    for(const e of night){assert.ok(species(e.speciesId),e.speciesId);assert.ok(e.weight>0&&e.minLevel<=e.maxLevel)}
    if(night.some(noct))assert.ok(share(night,noct)>share(patch.encounters,noct)+.1,patch.id);
    const wet=encountersFor(patch,{wet:true}),water=e=>species(e.speciesId).type==='water';
    if(patch.encounters.some(water)&&!patch.encounters.every(water))assert.ok(share(wet,water)>share(patch.encounters,water),patch.id);
  }
  // quiet daytime grass gets a visitor after dark, already grown to fit the local levels
  const meadow=map.grassPatches.find(p=>p.id==='grass-r1-1'),peak=map.grassPatches.find(p=>p.id==='grass-sf-1'&&p.zone==='starfall-plateau');
  assert.ok(encountersFor(meadow,{night:true}).some(e=>e.speciesId==='hushlet'));
  assert.ok(encountersFor(peak,{night:true}).some(e=>e.speciesId==='flaperor'||e.speciesId==='flapking'));
  assert.match(habitat('hushlet'),/night/);
});

test('Mistfen Marsh opens with the Ember Crest, every place in it and Stormspire Hall can be walked to, and Vesna gives the fourth crest',async()=>{
  const terrain=await load('world/terrain');
  const gate=[-39,-69];
  terrain.setHeldCrests(['Stone Crest','Tide Crest']);
  assert.equal(terrain.isWithinWalkableZones(...gate),false);
  terrain.setHeldCrests(['Stone Crest','Tide Crest','Ember Crest']);
  assert.equal(terrain.isWithinWalkableZones(...gate),true);
  // flood fill from Sunlit Forest, stepping like a player around every static collider and standing person
  const boxes=terrain.buildStaticAabbColliders();
  const people=map.npcs.map(n=>({id:n.id,x:n.x,z:n.z,radius:.55}));
  const step=.4,key=(x,z)=>Math.round(x/step)+','+Math.round(z/step);
  const seen=new Set([key(-38,-52)]),queue=[[-38,-52]];
  while(queue.length){
    const [x,z]=queue.pop();
    for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
      const nx=x+dx,nz=z+dz,k=key(nx,nz);
      if(seen.has(k)||!terrain.isPositionFree(nx,nz,.42,boxes,people))continue;
      seen.add(k);queue.push([nx,nz]);
    }
  }
  const near=(x,z,r)=>{for(let a=0;a<6.3;a+=.3)for(let d=.9;d<=r;d+=.3)if(seen.has(key(x+Math.cos(a)*d,z+Math.sin(a)*d)))return true;return false;};
  const zones=['mistfen-marsh','stormspire-hall'];
  const spots=[...map.npcs.filter(n=>zones.includes(n.zone)||n.id==='marsh-guard'),...map.signs.filter(s=>/mistfen|stormspire/.test(s.id)),...map.grassPatches.filter(p=>zones.includes(p.zone))];
  assert.ok(spots.length>=12);
  for(const s of spots)assert.ok(near(s.x,s.z,2.2),s.id+' cannot be reached');
  for(const p of map.grassPatches.filter(p=>p.zone==='mistfen-marsh'))for(const e of p.encounters)assert.ok(e.minLevel>=24&&e.maxLevel<=30,p.id);
  terrain.setHeldCrests([]);
  // the new families live in the marsh
  for(const id of ['sparkspore','mirelet'])assert.ok(map.grassPatches.some(p=>p.zone==='mistfen-marsh'&&p.encounters.some(e=>e.speciesId===id)),id);
  // Warden Vesna hands over the Storm Crest
  const st=reset(6);
  const vesna=map.npcs.find(n=>n.id==='warden-vesna');
  assert.equal(vesna.role,'gym-leader');
  const ctx=trainer(vesna);
  assert.equal(ctx.enemyParty.at(-1).speciesId,'stormcap');
  oneHitLeft(ctx.enemyParty);
  const b=fight(ctx);
  b.send('all');
  b.advance(60);await b.finish();
  assert.equal(b.result.outcome,'win');
  assert.ok(st.badges.includes('Storm Crest'));
});

test('side quests: givers exist, progress counts what was done before, a reward is paid once and survives a reload',async()=>{
  const q=await load('data/quests');
  for(const quest of q.QUESTS){
    const giver=map.npcs.find(n=>n.id===quest.giverId);
    assert.ok(giver,quest.id+' has no giver');
    assert.equal(giver.role,'villager',quest.id);
  }
  const st=reset(1);
  const pip=q.getQuest('pip-field-notes');
  assert.equal(q.questStatus(q.getQuest('osk-growing-up'),st),'locked');
  assert.equal(q.questForNpc('villager-pip',st).id,'pip-field-notes');
  assert.equal(q.questBeacon('villager-pip',st),'new');
  store.acceptQuest('pip-field-notes');
  assert.equal(q.questStatus(pip,st),'active');
  assert.equal(q.questBeacon('villager-pip',st),null);
  for(const id of ['acornip','pebblor','mossbug','ripploon'])store.registerCaught(id);
  assert.deepEqual(q.questProgress(pip,st),{have:5,need:5});
  assert.equal(q.questBeacon('villager-pip',st),'ready');
  const coins=st.coins,seeds=st.inventory['capture-orb'];
  store.completeQuest(pip.id,pip.reward);store.completeQuest(pip.id,pip.reward);
  assert.equal(st.coins,coins+500);assert.equal(st.inventory['capture-orb'],seeds+5);
  // the follow-up opens only now, and an already-met goal is ready the moment it is taken
  assert.equal(q.questForNpc('villager-pip',st).id,'pip-full-notebook');
  st.badges.push('Stone Crest');store.registerCaught('pyrodrake');
  store.acceptQuest('osk-growing-up');
  assert.equal(q.questStatus(q.getQuest('osk-growing-up'),st),'ready');
  store.setMode('overworld');store.save();
  assert.ok(store.load());
  const back=store.getState();
  assert.deepEqual(back.questsDone,['pip-field-notes']);
  assert.ok(back.questsTaken.includes('osk-growing-up'));
});

test('growth items: bought with coins, add whole levels outside battle and evolve on the spot',async()=>{
  const {buyItem,useFieldXpItem}=await load('systems/economy');
  const {getSpecies}=await load('data/creatures');
  const st=reset(1);
  st.coins=5000;
  assert.ok(buyItem('growth-drop').ok);assert.ok(buyItem('growth-elixir').ok);
  assert.equal(st.coins,5000-400-1800);
  const lead=st.party[0];
  const sp=getSpecies(lead.speciesId);
  assert.ok(sp.evolvesTo&&sp.evolveLevel);
  // one level short of evolving: a single drop brings the next form at once
  lead.level=sp.evolveLevel-1;lead.xp=0;
  const r1=useFieldXpItem('growth-drop',0);
  assert.ok(r1.ok,r1.message);
  assert.equal(lead.level,sp.evolveLevel);
  assert.equal(lead.speciesId,sp.evolvesTo);
  assert.equal(st.pendingEvolution,null);
  assert.equal(st.inventory['growth-drop'],0);
  assert.equal(useFieldXpItem('growth-drop',0).ok,false);
  const before=lead.level;
  assert.ok(useFieldXpItem('growth-elixir',0).ok);
  assert.equal(lead.level,Math.min(50,before+5));
  assert.ok(lead.maxHp>0&&lead.currentHp<=lead.maxHp);
  lead.level=50;st.inventory['growth-drop']=1;
  assert.equal(useFieldXpItem('growth-drop',0).ok,false);
  assert.equal(st.inventory['growth-drop'],1);
  // an old save without the new items still loads and can buy them
  store.setMode('overworld');store.save();
  const old=JSON.parse(saved);delete old.inventory['growth-drop'];delete old.inventory['growth-elixir'];saved=JSON.stringify(old);
  assert.ok(store.load());
  assert.ok(buyItem('growth-drop').ok||store.getState().coins<400);
});

test('rematch journey: Continue after the story starts it, everyone returns with new, stronger teams, old progress is kept',async()=>{
  const j=await load('systems/journey');
  const st=reset(3);
  st.party.forEach(m=>{m.level=40});
  // not before the story is finished
  assert.equal(j.shouldStartNextJourney(st),false);
  st.storyComplete=true;st.badges.push('Stone Crest','Tide Crest','Ember Crest');
  for(const id of j.JOURNEY_TRAINER_IDS.slice(0,10))store.markTrainerDefeated(id);
  st.questsTaken=['marsh-test'];
  assert.equal(j.shouldStartNextJourney(st),true);
  assert.equal(store.startNextJourney(),2);
  assert.equal(st.defeatedTrainers.length,0);
  assert.equal(st.pastDefeated.length,10);
  assert.equal(st.badges.length,3);
  assert.equal(j.shouldStartNextJourney(st),false);
  for(const id of j.JOURNEY_TRAINER_IDS){
    const npc=map.npcs.find(n=>n.id===id);
    const ctx=trainer(npc);
    const lvls=ctx.enemyParty.map(m=>m.level);
    assert.ok(Math.max(...lvls)>=38,id+' ace too weak: '+lvls);
    assert.ok(ctx.enemyParty.length>npc.party.length||ctx.enemyParty.length>=4,id+' got no extra creature');
    const story=npc.party.map(p=>p.speciesId).join();
    assert.notEqual(ctx.enemyParty.map(m=>m.speciesId).join(),story,id+' kept the same team');
    if(npc.badgeReward)assert.equal(ctx.badgeReward,st.badges.includes(npc.badgeReward)?undefined:npc.badgeReward,id+' crest');
    assert.ok(ctx.rewardCoins>=(npc.rewardCoins??200),id);
  }
  // the same team every time it is fought in this journey
  const vesna=map.npcs.find(n=>n.id==='warden-nilo');
  assert.deepEqual(trainer(vesna).enemyParty.map(m=>m.speciesId),trainer(vesna).enemyParty.map(m=>m.speciesId));
  // wild creatures are stronger, old save without journey fields loads as journey 1
  assert.equal(j.wildLevelBonus(st),10);
  store.setMode('overworld');store.save();
  const old=JSON.parse(saved);delete old.journey;delete old.pastDefeated;saved=JSON.stringify(old);
  assert.ok(store.load());
  assert.equal(j.journeyOf(store.getState()),1);
  // after every trainer is beaten again, the next Continue starts journey 3
  saved=JSON.stringify({...old,journey:2,pastDefeated:[],defeatedTrainers:[...j.JOURNEY_TRAINER_IDS]});
  assert.ok(store.load());
  assert.equal(j.shouldStartNextJourney(store.getState()),true);
});

test('Frostveil Isle: ferry only for champions on a rematch journey, every place on the island can be walked to, teams grow with the player, Isolde gives the fifth crest',async()=>{
  const terrain=await load('world/terrain');
  const j=await load('systems/journey');
  const fv=await load('world/frostveil');
  const {CREST_COUNT}=await load('systems/fieldGuide');
  assert.equal(CREST_COUNT,16);
  const st=reset(3);
  assert.equal(j.frostveilOpen(st),false);
  st.storyComplete=true;assert.equal(j.frostveilOpen(st),false);
  store.startNextJourney();assert.equal(j.frostveilOpen(st),true);
  // both ferry ends stand on walkable ground
  for(const p of [fv.FROSTVEIL_ARRIVAL,fv.TIDEWATER_DOCK])assert.ok(terrain.isWithinWalkableZones(p.x,p.z),JSON.stringify(p));
  // flood fill from the arrival point
  const boxes=terrain.buildStaticAabbColliders();
  const people=map.npcs.map(n=>({id:n.id,x:n.x,z:n.z,radius:.55}));
  const step=.4,key=(x,z)=>Math.round(x/step)+','+Math.round(z/step);
  const a=fv.FROSTVEIL_ARRIVAL;
  assert.ok(terrain.isPositionFree(a.x,a.z,.42,boxes,people));
  const seen=new Set([key(a.x,a.z)]),queue=[[a.x,a.z]];
  while(queue.length){
    const [x,z]=queue.pop();
    for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
      const nx=x+dx,nz=z+dz,k=key(nx,nz);
      if(seen.has(k)||!terrain.isPositionFree(nx,nz,.42,boxes,people))continue;
      seen.add(k);queue.push([nx,nz]);
    }
  }
  const near=(x,z,r)=>{for(let a=0;a<6.3;a+=.3)for(let d=.9;d<=r;d+=.3)if(seen.has(key(x+Math.cos(a)*d,z+Math.sin(a)*d)))return true;return false;};
  const zones=['frostveil-harbor','frostveil-wilds','frostveil-hall'];
  const spots=[...map.npcs.filter(n=>zones.includes(n.zone)),...map.signs.filter(s=>/frostveil/.test(s.id)),...map.grassPatches.filter(p=>zones.includes(p.zone))];
  assert.ok(spots.length>=12);
  for(const s of spots)assert.ok(near(s.x,s.z,2.2),s.id+' cannot be reached');
  // the island cannot be walked to from the valley: nothing between them is walkable
  for(let z=30;z<360;z+=4)assert.equal(terrain.isWithinWalkableZones(0,z),false,'z '+z);
  // island trainers are never weaker than their design, and grow past a strong player
  const isolde=map.npcs.find(n=>n.id==='warden-isolde');
  assert.equal(isolde.badgeReward,'Frost Crest');
  st.party.forEach(m=>{m.level=30});
  assert.equal(trainer(isolde).enemyParty.at(-1).level,48);
  st.party[0].level=47;
  assert.equal(trainer(isolde).enemyParty.at(-1).level,50);
  assert.ok(!j.JOURNEY_TRAINER_IDS.includes('warden-isolde'));
  const ctx=trainer(isolde);
  oneHitLeft(ctx.enemyParty);
  const b=fight(ctx);
  b.send('all');
  b.advance(30);await b.finish();
  assert.equal(b.result.outcome,'win');
  assert.ok(st.badges.includes('Frost Crest'));
});

test('the families of the first partners are the rare ones: in the wild only in the First Tree, the old three about one meeting in eight, the four of the table about one in thirty, and a cub stays a cub',async()=>{
  const d=await load('data/tree');
  const {rollWild}=await load('world/wildlife');
  assert.equal(CREATURE_LIST.filter(sp=>isRare(sp.id)).length,35);
  assert.equal(CREATURE_LIST.filter(sp=>isPartner(sp.id)).length,20);
  for(const id of [...STARTER_IDS,...FIRST_STARTER_IDS])for(const sp of family(id)){assert.ok(isRare(sp.id),sp.id);assert.equal(isPartner(sp.id),STARTER_IDS.includes(id));}
  assert.ok(!isRare('acornip')&&!isRare('nimbuluma'));
  // each family has its own part of the tree, and nobody meets one anywhere else, whatever the sky does
  const home={rootwater:['aquashell','hippuddle'],'warm-hollow':['sproutling','coalf'],'golden-crown':['emberkit','jerbolt'],'tree-foot':['panglet']};
  const met=new Set(),first=id=>family(id)[0].id,sum=l=>l.reduce((a,e)=>a+e.weight,0);
  for(const patch of map.grassPatches)for(const sky of [undefined,{night:true},{wet:true},{night:true,wet:true}]){
    const list=encountersFor(patch,sky),rare=list.filter(e=>isRare(e.speciesId));
    if(!home[patch.zone]){assert.deepEqual(rare,[],patch.id);continue;}
    const all=sum(list),old=sum(rare.filter(e=>!isPartner(e.speciesId)))/all,share=sum(rare.filter(e=>isPartner(e.speciesId)))/all;
    if(patch.zone!=='tree-foot')assert.ok(old>=.1&&old<=.14,patch.id+' '+old.toFixed(3));
    assert.ok(share>=.02&&share<=.04,patch.id+' '+share.toFixed(3));
    for(const e of rare){
      met.add(first(e.speciesId));assert.ok(home[patch.zone].includes(first(e.speciesId)),patch.id);
      for(const level of [e.minLevel,e.maxLevel])assert.equal(formAt(first(e.speciesId),level),e.speciesId,patch.id+' '+level);
    }
    // nobody meets the family of their own first partner; the other three are all there
    for(const own of STARTER_IDS){
      const seen=new Set(encountersFor(patch,sky,own).map(e=>first(e.speciesId)));
      assert.ok(!seen.has(own),patch.id);
      for(const id of home[patch.zone])if(id!==own)assert.ok(seen.has(id));
    }
    assert.deepEqual(encountersFor(patch,sky,'emberkit'),list); // an older save meets all four
  }
  assert.deepEqual([...met].sort(),Object.values(home).flat().sort());
  // the later journeys make the grass stronger, but no cub of level fifty comes out of it
  const st=reset();
  for(const journey of [1,2,5]){
    st.journey=journey;
    for(const patch of d.TREE_PATCHES)for(let r=.0025;r<1;r+=.005){
      Math.random=()=>r;
      const {speciesId,level}=rollWild(patch);
      if(isRare(speciesId))assert.equal(formAt(speciesId,level),speciesId,speciesId+' '+level);
      if([...STARTER_IDS,...FIRST_STARTER_IDS].includes(speciesId))assert.ok(level<10);
    }
  }
  // the field guide keeps the secret until the little door is open
  for(const id of [...STARTER_IDS,...FIRST_STARTER_IDS]){
    assert.match(habitat(id,['Stone Crest']),/Nobody knows where they come from/);
    assert.match(habitat(id,['Fossil Crest']),/the First Tree/);
  }
  assert.match(habitat('aquashell',['Fossil Crest']),/Rootwater/);
  assert.match(habitat('coalf',['Fossil Crest']),/hardly anybody.*Warm Hollow/);
});

test("four partners on Dr. Maren's table: each in reach, Kai takes the one with the edge, nobody else has one, and they hardly ever stay in a Bond Seed",async()=>{
  const {getTypeEffectiveness:times}=await load('data/typesChart');
  const {calculateCatchChecks}=await load('systems/battleMath');
  const {ITEMS}=await load('data/items');
  const {rematchParty,isRematchTrainer}=await load('systems/journey');
  assert.deepEqual(map.starterOrbs.map(o=>o.speciesId),[...STARTER_IDS]);
  assert.equal(new Set(STARTER_IDS.map(id=>family(id)[0].type)).size,4);
  for(const ids of [STARTER_IDS,FIRST_STARTER_IDS]){
    assert.deepEqual(ids.map(rivalOf).sort(),[...ids].sort());
    const type=id=>family(id)[0].type;
    for(const id of ids)assert.ok(times(type(rivalOf(id)),type(id))>=2*times(type(id),type(rivalOf(id))),id);
  }
  for(const id of STARTER_IDS){
    Math.random=()=>.65;store.resetNewGame();store.chooseStarter(id);
    assert.equal(store.getState().party[0].speciesId,id);
    const kai=trainer(map.npcs.find(n=>n.id==='rival-kai'));
    assert.equal(kai.enemyParty[0].speciesId,rivalOf(id));
    const st=store.getState();st.journey=3;st.party[0].level=45;
    for(const n of map.npcs.filter(n=>n.party?.length&&isRematchTrainer(n)))for(const m of rematchParty(n,st))
      if(isPartner(m.speciesId))assert.equal(family(m.speciesId)[0].id,rivalOf(id),n.id);
  }
  // down to its last point, with the best Bond Seed: a handful in a hundred; an ordinary creature nearly always
  const odds=(id,hp,item)=>{const m=mon(id,9);m.currentHp=Math.max(1,Math.round(m.maxHp*hp));let n=0,x=1;Math.random=()=>(x=x*16807%2147483647)/2147483647;for(let i=0;i<4000;i++)if(calculateCatchChecks(m,item).caught)n++;return n/4000;};
  const best=Object.values(ITEMS).filter(i=>i.catchMultiplier).sort((a,b)=>b.catchMultiplier-a.catchMultiplier)[0];
  for(const id of STARTER_IDS){
    assert.ok(odds(id,0,best)>.08&&odds(id,0,best)<.16,id+' '+odds(id,0,best));
    assert.ok(odds(id,1,best)<.07,id+' '+odds(id,1,best));
    assert.ok(odds(id,0,best)<odds('emberkit',0,best)/4);
  }
  reset();
});

test('The First Tree: Burr opens the little door after the Fossil Crest, the foot and the crown can be walked to the last corner, nobody walks through trunk, roots or houses, Ida is met three times in order, Maple gives the sixteenth crest',async()=>{
  const terrain=await load('world/terrain');
  const j=await load('systems/journey');
  const d=await load('data/tree');
  const st=reset(3);
  const before=['Stone Crest','Tide Crest','Ember Crest','Sun Crest','Pearl Crest','Jade Crest','Brass Crest','Crater Crest','Truffle Crest','Feather Crest','Carousel Crest','Quill Crest'];
  st.badges=[...before];assert.equal(j.treeOpen(st),false);
  st.badges=[...before,'Fossil Crest'];assert.equal(j.treeOpen(st),true);
  const boxes=terrain.buildStaticAabbColliders();
  const people=map.npcs.map(n=>({id:n.id,x:n.x,z:n.z,radius:.55}));
  const free=(x,z)=>terrain.isPositionFree(x,z,.42,boxes,people);
  // both ends of both ways
  for(const p of [d.TREE_ARRIVAL,d.WILLOWBROOK_LANDING,d.CROWN_ARRIVAL,d.FOOT_LANDING])assert.ok(free(p.x,p.z),JSON.stringify(p));
  const step=.4;
  const walk=(a)=>{
    const key=(x,z)=>Math.round((x-a.x)/step)+','+Math.round((z-a.z)/step);
    const seen=new Set([key(a.x,a.z)]),queue=[[a.x,a.z]];
    while(queue.length){
      const [x,z]=queue.pop();
      for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
        const nx=x+dx,nz=z+dz,k=key(nx,nz);
        if(seen.has(k)||!free(nx,nz))continue;
        seen.add(k);queue.push([nx,nz]);
      }
    }
    return (x,z,r)=>{for(let a=0;a<6.3;a+=.3)for(let d=.9;d<=r;d+=.3)if(seen.has(key(x+Math.cos(a)*d,z+Math.sin(a)*d)))return true;return false;};
  };
  const zones=['acornwick','tree-foot','rootwater','warm-hollow','golden-crown','topmost-nest'];
  const folk=map.npcs.filter(n=>zones.includes(n.zone));
  assert.ok(folk.length>=20,String(folk.length));
  const places=[...folk,...d.TREE_SIGNS,...d.TREE_PATCHES];
  const foot=walk(d.TREE_ARRIVAL),crown=walk(d.CROWN_ARRIVAL);
  assert.deepEqual(places.filter(s=>!(d.isInCrown(s.z)?crown:foot)(s.x,s.z,2.2)).map(s=>s.id),[],'cannot be reached');
  // the crown is up there: only the stair leads to it, and back down
  assert.ok(!foot(d.CROWN_ARRIVAL.x,d.CROWN_ARRIVAL.z,2.2)&&!crown(d.TREE_ARRIVAL.x,d.TREE_ARRIVAL.z,2.2));
  assert.ok(foot(d.FOOT_LANDING.x,d.FOOT_LANDING.z,1.5));
  // everybody and every sign stands on the ground and in nobody's wall
  for(const s of [...folk,...d.TREE_SIGNS]){
    const others=boxes.filter(b=>!(Math.hypot(b.x-s.x,b.z-s.z)<.05&&b.w<1.6)); // a sign has a collider of its own
    assert.ok(terrain.isPositionFree(s.x,s.z,.3,others,[]),s.id+' stands in something');
    assert.ok(d.isInTree(s.z),s.id);
  }
  for(const p of d.TREE_PATCHES){
    let open=0,all=0;
    for(let x=p.x-p.w/2;x<=p.x+p.w/2;x+=.5)for(let z=p.z-p.d/2;z<=p.z+p.d/2;z+=.5){all++;if(free(x,z))open++;}
    assert.ok(open/all>.75,p.id+' '+(open/all).toFixed(2));
    for(const e of p.encounters)for(const level of [e.minLevel,e.maxLevel])assert.equal(formAt(e.speciesId,level),e.speciesId,p.id+' '+e.speciesId+' '+level);
  }
  // trunk, roots, houses and water are for looking at, not for walking through
  const [cx,cz]=d.HOLLOW_CACTI[0];
  for(const p of [d.TRUNK,d.GREAT_MAP,d.STEM,d.WING_STAND,{x:cx,z:cz},{x:d.LAKE.x+20,z:d.LAKE.z},...d.ACORN_HOUSES,...d.ROOTS.flat().map(([x,z])=>({x,z}))])assert.equal(free(p.x,p.z),false,JSON.stringify(p));
  // the squirrels have their bodies, and they are nobody's creatures
  const {FOLK}=await load('data/folk');
  for(const n of folk)if(n.folk)assert.ok(FOLK[n.folk],n.folk);
  assert.ok(folk.filter(n=>n.folk).length>=10);
  // no way in or out on foot
  for(let z=-4930;z<-4150;z+=4)if(z<-4853||z>-4437||(z>-4745&&z<-4542))for(const x of [-60,0,60])assert.equal(terrain.isWithinWalkableZones(x,z),false,'walkable '+x+','+z);
  // the teams fit their levels
  assert.deepEqual(folk.flatMap(n=>(n.party??[]).filter(m=>formAt(m.speciesId,m.level)!==m.speciesId).map(m=>n.id+' '+m.speciesId+' '+m.level)),[]);
  // Ida: each meeting after the one before, and stronger
  const ida=['ida-foot','ida-crown','ida-nest'].map(id=>map.npcs.find(n=>n.id===id));
  assert.deepEqual(ida.map(n=>n.requiresDefeated),[undefined,'ida-foot','ida-crown']);
  const top=ida.map(n=>Math.max(...n.party.map(m=>m.level)));
  assert.ok(top[0]<top[1]&&top[1]<top[2]);
  // the valley's own story does not wait for the squirrels
  for(const n of folk)assert.ok(!j.JOURNEY_TRAINER_IDS.includes(n.id),n.id);
  const maple=map.npcs.find(n=>n.id==='warden-maple');
  const ctx=trainer(maple);
  assert.equal(ctx.enemyParty.at(-1).speciesId,maple.party.at(-1).speciesId);
  oneHitLeft(ctx.enemyParty);
  const b=fight(ctx);
  b.send('all');
  b.advance(60);await b.finish();
  assert.equal(b.result.outcome,'win');
  assert.ok(st.badges.includes('Acorn Crest'));
});

test('a wild rare one is never knocked out: the last blow leaves it one point, and then it can be bonded',async()=>{
  const st=reset();
  st.party[0]=mon('sunsovereign',50);
  const b=fight(wild('aquashell',8));
  for(let i=0;i<12;i++){b.send('move:0');b.advance(2);}
  assert.equal(b.v.enemy.currentHp,1);assert.equal(b.result,undefined);
  st.inventory['capture-orb']=20;
  for(let i=0;i<20&&!b.result;i++){Math.random=()=>0;b.send('item:capture-orb');b.advance(5);await Promise.resolve();}
  await b.done;assert.equal(b.result.outcome,'caught');
  // everybody else still can be, and so can a trainer's own
  reset().party[0]=mon('sunsovereign',50);
  const c=fight(wild('mossbug',4));
  for(let i=0;i<12&&!c.result;i++){c.send('move:0');c.advance(2);await Promise.resolve();}
  await c.finish();assert.equal(c.result.outcome,'win');
});

test('Maple gives her crest once, and whoever won the Cup before the First Tree was there is sent to it too',async()=>{
  const {objective}=await load('systems/fieldGuide');
  const st=reset(3),maple=map.npcs.find(n=>n.id==='warden-maple');
  assert.equal(trainer(maple).badgeReward,'Acorn Crest');
  const earlier=['Stone Crest','Tide Crest','Ember Crest','Storm Crest','Sun Crest','Pearl Crest','Jade Crest','Brass Crest','Crater Crest','Truffle Crest','Feather Crest','Carousel Crest','Quill Crest'];
  Object.assign(st,{badges:[...earlier,'Fossil Crest'],storyComplete:true,cupWins:1,playerPos:{...st.playerPos,x:0,z:0}});
  st.defeatedTrainers=['kai-summit'];
  assert.equal(objective(st).point?.id,'doorkeeper-burr');
  st.badges=[...earlier];
  assert.notEqual(objective(st).point?.id,'doorkeeper-burr');
  st.badges=[...earlier,'Fossil Crest','Acorn Crest'];
  assert.equal(objective(st).label,'Find new species');
  st.journey=2;
  const again=trainer(maple);
  assert.equal(again.badgeReward,undefined);
  assert.notDeepEqual(again.trainerDialogueAfter,maple.dialogueAfter);
});

test('Rootwater can be heard at the foot of the First Tree, and nothing of the valley’s lake in its crown',async()=>{
  const {soundsAt}=await load('world/soundscape');
  const d=await load('data/tree'),[fx,fz]=d.ROOT_FALLS[1];
  assert.ok(soundsAt(fx,fz+14).lake.away<6);
  const {away,z}=soundsAt(d.TREE_ARRIVAL.x,d.TREE_ARRIVAL.z).lake;
  assert.ok(away>8&&away<120&&d.isInTree(z),String(away));
  assert.ok(soundsAt(d.CROWN_ARRIVAL.x,d.CROWN_ARRIVAL.z).lake.away>500);
});

test('the little door in Willowbrook can be reached, and stands in nobody’s way',async()=>{
  const terrain=await load('world/terrain');
  const d=await load('data/tree');
  const all=terrain.buildStaticAabbColliders();
  const own=b=>d.DOOR_STUMP_COLLIDERS.some(o=>o.x===b.x&&o.z===b.z&&o.w===b.w);
  assert.equal(all.filter(own).length,d.DOOR_STUMP_COLLIDERS.length);
  const people=map.npcs.map(n=>({id:n.id,x:n.x,z:n.z,radius:.55}));
  const spawn=map.playerSpawn,step=.4,key=(x,z)=>Math.round((x-spawn.x)/step)+','+Math.round((z-spawn.z)/step);
  const flood=(boxes,who)=>{
    const seen=new Set([key(spawn.x,spawn.z)]),queue=[[spawn.x,spawn.z]];
    while(queue.length){
      const [x,z]=queue.pop();
      for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
        const nx=x+dx,nz=z+dz,k=key(nx,nz);
        if(z<-20||seen.has(k)||!terrain.isPositionFree(nx,nz,.42,boxes,who))continue;
        seen.add(k);queue.push([nx,nz]);
      }
    }
    return seen;
  };
  const now=flood(all,people),earlier=flood(all.filter(b=>!own(b)),people.filter(p=>p.id!==d.STUMP_OUT));
  const near=(p,r)=>{for(let a=0;a<6.3;a+=.3)for(let q=.9;q<=r;q+=.3)if(now.has(key(p.x+Math.cos(a)*q,p.z+Math.sin(a)*q)))return true;return false;};
  const burr=map.npcs.find(n=>n.id===d.STUMP_OUT);
  assert.ok(near(burr,1.8)&&now.has(key(d.WILLOWBROOK_LANDING.x,d.WILLOWBROOK_LANDING.z)));
  assert.ok(near(d.DOOR_STUMP,2.6));
  // what was open before is open still, except for the ground they stand on
  const theirs=(k)=>{const [i,q]=k.split(',').map(Number),x=spawn.x+i*step,z=spawn.z+q*step;return Math.hypot(x-burr.x,z-burr.z)<1.2||Math.hypot(x-d.DOOR_STUMP.x,z-d.DOOR_STUMP.z)<3.2;};
  assert.deepEqual([...earlier].filter(k=>!now.has(k)&&!theirs(k)),[]);
  for(const n of map.npcs)if(n.id!==burr.id)assert.ok(Math.hypot(n.x-burr.x,n.z-burr.z)>1.6&&Math.hypot(n.x-d.DOOR_STUMP.x,n.z-d.DOOR_STUMP.z)>2.6,n.id);
  for(const s of [...map.signs,...map.starterOrbs])assert.ok(Math.hypot(s.x-burr.x,s.z-burr.z)>1.4&&Math.hypot(s.x-d.DOOR_STUMP.x,s.z-d.DOOR_STUMP.z)>2.4,s.id??s.speciesId);
  for(const b of all)if(!own(b))for(const o of d.DOOR_STUMP_COLLIDERS)assert.ok(Math.abs(b.x-o.x)>=(b.w+o.w)/2||Math.abs(b.z-o.z)>=(b.d+o.d)/2,'the stump stands in '+JSON.stringify(b));
});

test('Yesterdale: Scoop leads through the stone shell after the Quill Crest, every place can be walked to, nobody walks through bones, river or tar, Hugo is met three times in order, Dodora gives the fifteenth crest',async()=>{
  const terrain=await load('world/terrain');
  const j=await load('systems/journey');
  const d=await load('data/dale');
  const st=reset(3);
  const before=['Stone Crest','Tide Crest','Ember Crest','Sun Crest','Pearl Crest','Jade Crest','Brass Crest','Crater Crest','Truffle Crest','Feather Crest','Carousel Crest'];
  st.badges=[...before];assert.equal(j.daleOpen(st),false);
  st.badges=[...before,'Quill Crest'];assert.equal(j.daleOpen(st),true);
  const boxes=terrain.buildStaticAabbColliders();
  const people=map.npcs.map(n=>({id:n.id,x:n.x,z:n.z,radius:.55}));
  for(const p of [d.DALE_ARRIVAL,d.PLATEAU_LANDING])assert.ok(terrain.isPositionFree(p.x,p.z,.42,boxes,people),JSON.stringify(p));
  const step=.4,key=(x,z)=>Math.round(x/step)+','+Math.round(z/step),a=d.DALE_ARRIVAL;
  const seen=new Set([key(a.x,a.z)]),queue=[[a.x,a.z]];
  while(queue.length){
    const [x,z]=queue.pop();
    for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
      const nx=x+dx,nz=z+dz,k=key(nx,nz);
      if(seen.has(k)||!terrain.isPositionFree(nx,nz,.42,boxes,people))continue;
      seen.add(k);queue.push([nx,nz]);
    }
  }
  const near=(x,z,r)=>{for(let a=0;a<6.3;a+=.3)for(let d=.9;d<=r;d+=.3)if(seen.has(key(x+Math.cos(a)*d,z+Math.sin(a)*d)))return true;return false;};
  const zones=['stillhere','fern-deep','long-skeleton','big-step'];
  const folk=map.npcs.filter(n=>zones.includes(n.zone));
  assert.ok(folk.length>=18,String(folk.length));
  for(const s of [...folk,...d.DALE_SIGNS,...d.DALE_PATCHES])assert.ok(near(s.x,s.z,2.2),s.id+' cannot be reached');
  for(const n of folk)assert.ok(n.z<-3750,n.id);
  // eggs, bones, river and tar are for looking at, not for walking through
  for(const p of [d.BIG_EGG,d.TAR,d.MAIL_SACK,d.LOOKOUT,...d.EGG_HOUSES,{x:d.DALE.x+16,z:d.DALE_RIVER.z},{x:d.DALE.x-d.SKELETON.half,z:d.SKELETON.ribs},d.GREAT_POUR.pool])assert.equal(terrain.isPositionFree(p.x,p.z,.42,boxes,people),false,JSON.stringify(p));
  // the dodos have their bodies, and they are nobody's creatures
  const {FOLK}=await load('data/folk');
  for(const n of folk)if(n.folk)assert.ok(FOLK[n.folk],n.folk);
  assert.ok(folk.filter(n=>n.folk).length>=10);
  // no way in or out on foot
  for(let z=-4240;z<-3650;z+=4)if(z<-4140||z>-3930)for(const x of [-60,0,60])assert.equal(terrain.isWithinWalkableZones(x,z),false,'walkable '+x+','+z);
  // every family of the valley starts in its grass
  const kinds=new Set(d.DALE_PATCHES.flatMap(p=>p.encounters.map(e=>e.speciesId)));
  for(const id of ['resnip','necklet','budhorn','sippling'])assert.ok(kinds.has(id),id);
  // Hugo: each meeting after the one before, and stronger
  const hugo=['hugo-deep','hugo-skeleton','hugo-step'].map(id=>map.npcs.find(n=>n.id===id));
  assert.deepEqual(hugo.map(n=>n.requiresDefeated),[undefined,'hugo-deep','hugo-skeleton']);
  const top=hugo.map(n=>Math.max(...n.party.map(m=>m.level)));
  assert.ok(top[0]<top[1]&&top[1]<top[2]);
  // the valley's own story does not wait for the dodos
  for(const n of folk)assert.ok(!j.JOURNEY_TRAINER_IDS.includes(n.id),n.id);
  const dodora=map.npcs.find(n=>n.id==='warden-dodora');
  const ctx=trainer(dodora);
  assert.equal(ctx.enemyParty.at(-1).speciesId,map.npcs.find(n=>n.id==='warden-dodora').party.at(-1).speciesId);
  oneHitLeft(ctx.enemyParty);
  const b=fight(ctx);
  b.send('all');
  b.advance(60);await b.finish();
  assert.equal(b.result.outcome,'win');
  assert.ok(st.badges.includes('Fossil Crest'));
});

test('Pagewood: Tuffet opens the big book after the Carousel Crest, every place can be walked to, nobody walks through the shelves or the ink, Penny is met three times in order, Prudence gives the fourteenth crest',async()=>{
  const terrain=await load('world/terrain');
  const j=await load('systems/journey');
  const d=await load('data/library');
  const st=reset(3);
  const before=['Stone Crest','Tide Crest','Ember Crest','Sun Crest','Pearl Crest','Jade Crest','Brass Crest','Crater Crest','Truffle Crest','Feather Crest'];
  st.badges=[...before];assert.equal(j.libraryOpen(st),false);
  st.badges=[...before,'Carousel Crest'];assert.equal(j.libraryOpen(st),true);
  const boxes=terrain.buildStaticAabbColliders();
  const people=map.npcs.map(n=>({id:n.id,x:n.x,z:n.z,radius:.55}));
  for(const p of [d.LIBRARY_ARRIVAL,d.LAKESHORE_LANDING])assert.ok(terrain.isPositionFree(p.x,p.z,.42,boxes,people),JSON.stringify(p));
  const step=.4,key=(x,z)=>Math.round(x/step)+','+Math.round(z/step),a=d.LIBRARY_ARRIVAL;
  const seen=new Set([key(a.x,a.z)]),queue=[[a.x,a.z]];
  while(queue.length){
    const [x,z]=queue.pop();
    for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
      const nx=x+dx,nz=z+dz,k=key(nx,nz);
      if(seen.has(k)||!terrain.isPositionFree(nx,nz,.42,boxes,people))continue;
      seen.add(k);queue.push([nx,nz]);
    }
  }
  const near=(x,z,r)=>{for(let a=0;a<6.3;a+=.3)for(let d=.9;d<=r;d+=.3)if(seen.has(key(x+Math.cos(a)*d,z+Math.sin(a)*d)))return true;return false;};
  const zones=['hushwick','redleaf-row','inkwell-glade','open-page'];
  const folk=map.npcs.filter(n=>zones.includes(n.zone));
  assert.ok(folk.length>=18,String(folk.length));
  for(const s of [...folk,...d.LIBRARY_SIGNS,...d.LIBRARY_PATCHES])assert.ok(near(s.x,s.z,2.2),s.id+' cannot be reached');
  for(const n of folk)assert.ok(n.z<-3250,n.id);
  // books, tree and ink are for looking at, not for walking through
  for(const p of [d.HUSH_TREE,d.INK_LAKE,d.INK_BOTTLE,d.ARMCHAIR,...d.OWL_HOUSES,{x:d.LIBRARY.x+20,z:d.LIBRARY.z-20}])assert.equal(terrain.isPositionFree(p.x,p.z,.42,boxes,people),false,JSON.stringify(p));
  // the owls have their bodies, and they are nobody's creatures
  const {FOLK}=await load('data/folk');
  for(const n of folk)if(n.folk)assert.ok(FOLK[n.folk],n.folk);
  assert.ok(folk.filter(n=>n.folk).length>=10);
  // no way in or out on foot
  for(let z=-3710;z<-3150;z+=4)if(z<-3622||z>-3446)for(const x of [-60,0,60])assert.equal(terrain.isWithinWalkableZones(x,z),false,'walkable '+x+','+z);
  // every family of the library starts in its grass
  const kinds=new Set(d.LIBRARY_PATCHES.flatMap(p=>p.encounters.map(e=>e.speciesId)));
  for(const id of ['conkit','fawnel','creaslet','leaflit'])assert.ok(kinds.has(id),id);
  // Penny: each meeting after the one before, and stronger
  const penny=['penny-row','penny-glade','penny-page'].map(id=>map.npcs.find(n=>n.id===id));
  assert.deepEqual(penny.map(n=>n.requiresDefeated),[undefined,'penny-row','penny-glade']);
  const top=penny.map(n=>Math.max(...n.party.map(m=>m.level)));
  assert.ok(top[0]<top[1]&&top[1]<top[2]);
  // the valley's own story does not wait for the owls
  for(const n of folk)assert.ok(!j.JOURNEY_TRAINER_IDS.includes(n.id),n.id);
  const prudence=map.npcs.find(n=>n.id==='warden-prudence');
  const ctx=trainer(prudence);
  assert.equal(ctx.enemyParty.at(-1).speciesId,map.npcs.find(n=>n.id==='warden-prudence').party.at(-1).speciesId);
  oneHitLeft(ctx.enemyParty);
  const b=fight(ctx);
  b.send('all');
  b.advance(60);await b.finish();
  assert.equal(b.result.outcome,'win');
  assert.ok(st.badges.includes('Quill Crest'));
});

test('Merrymoor: Smudge holds the curtain after the Feather Crest, every place can be walked to, nobody walks through the rides, Magnus is met three times in order, Ottoline gives the thirteenth crest',async()=>{
  const terrain=await load('world/terrain');
  const j=await load('systems/journey');
  const d=await load('data/park');
  const st=reset(3);
  const before=['Stone Crest','Tide Crest','Ember Crest','Sun Crest','Pearl Crest','Jade Crest','Brass Crest','Crater Crest','Truffle Crest'];
  st.badges=[...before];assert.equal(j.parkOpen(st),false);
  st.badges=[...before,'Feather Crest'];assert.equal(j.parkOpen(st),true);
  const boxes=terrain.buildStaticAabbColliders();
  const people=map.npcs.map(n=>({id:n.id,x:n.x,z:n.z,radius:.55}));
  for(const p of [d.PARK_ARRIVAL,d.MARSH_LANDING])assert.ok(terrain.isPositionFree(p.x,p.z,.42,boxes,people),JSON.stringify(p));
  const step=.4,key=(x,z)=>Math.round(x/step)+','+Math.round(z/step),a=d.PARK_ARRIVAL;
  const seen=new Set([key(a.x,a.z)]),queue=[[a.x,a.z]];
  while(queue.length){
    const [x,z]=queue.pop();
    for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
      const nx=x+dx,nz=z+dz,k=key(nx,nz);
      if(seen.has(k)||!terrain.isPositionFree(nx,nz,.42,boxes,people))continue;
      seen.add(k);queue.push([nx,nz]);
    }
  }
  const near=(x,z,r)=>{for(let a=0;a<6.3;a+=.3)for(let d=.9;d<=r;d+=.3)if(seen.has(key(x+Math.cos(a)*d,z+Math.sin(a)*d)))return true;return false;};
  const zones=['stubtown','the-midway','loop-meadow','big-top'];
  const folk=map.npcs.filter(n=>zones.includes(n.zone));
  assert.ok(folk.length>=18,String(folk.length));
  for(const s of [...folk,...d.PARK_SIGNS,...d.PARK_PATCHES])assert.ok(near(s.x,s.z,2.2),s.id+' cannot be reached');
  for(const n of folk)assert.ok(n.z<-2750,n.id);
  // the rides are for looking at, not for walking through
  for(const p of [d.CAROUSEL,d.BIG_WHEEL,d.CHAIR_SWING,d.TEACUPS])assert.equal(terrain.isPositionFree(p.x,p.z,.42,boxes,people),false,JSON.stringify(p));
  // the raccoons have their bodies, and they are nobody's creatures
  const {FOLK}=await load('data/folk');
  for(const n of folk)if(n.folk)assert.ok(FOLK[n.folk],n.folk);
  assert.ok(folk.filter(n=>n.folk).length>=10);
  // no way in or out on foot
  for(let z=-3210;z<-2620;z+=4)if(z<-3130||z>-2944)for(const x of [-60,0,60])assert.equal(terrain.isWithinWalkableZones(x,z),false,'walkable '+x+','+z);
  // every family of the park starts in its grass
  const kinds=new Set(d.PARK_PATCHES.flatMap(p=>p.encounters.map(e=>e.speciesId)));
  for(const id of ['stitchpup','whinnikin','boinglet','tuxlet'])assert.ok(kinds.has(id),id);
  // Magnus: each meeting after the one before, and stronger
  const magnus=['magnus-midway','magnus-meadow','magnus-ring'].map(id=>map.npcs.find(n=>n.id===id));
  assert.deepEqual(magnus.map(n=>n.requiresDefeated),[undefined,'magnus-midway','magnus-meadow']);
  const top=magnus.map(n=>Math.max(...n.party.map(m=>m.level)));
  assert.ok(top[0]<top[1]&&top[1]<top[2]);
  // the valley's own story does not wait for the raccoons
  for(const n of folk)assert.ok(!j.JOURNEY_TRAINER_IDS.includes(n.id),n.id);
  const ottoline=map.npcs.find(n=>n.id==='warden-ottoline');
  const ctx=trainer(ottoline);
  assert.equal(ctx.enemyParty.at(-1).speciesId,map.npcs.find(n=>n.id==='warden-ottoline').party.at(-1).speciesId);
  oneHitLeft(ctx.enemyParty);
  const b=fight(ctx);
  b.send('all');
  b.advance(60);await b.finish();
  assert.equal(b.result.outcome,'win');
  assert.ok(st.badges.includes('Carousel Crest'));
});

test('Loftwhistle: Pim announces the player after the Truffle Crest, every place can be walked to, nobody walks on the clouds, Tilda is met three times in order, Capriola gives the twelfth crest',async()=>{
  const terrain=await load('world/terrain');
  const j=await load('systems/journey');
  const d=await load('data/castles');
  const st=reset(3);
  const before=['Stone Crest','Tide Crest','Ember Crest','Sun Crest','Pearl Crest','Jade Crest','Brass Crest','Crater Crest'];
  st.badges=[...before];assert.equal(j.castlesOpen(st),false);
  st.badges=[...before,'Truffle Crest'];assert.equal(j.castlesOpen(st),true);
  const boxes=terrain.buildStaticAabbColliders();
  const people=map.npcs.map(n=>({id:n.id,x:n.x,z:n.z,radius:.55}));
  for(const p of [d.CASTLES_ARRIVAL,d.SUMMIT_LANDING])assert.ok(terrain.isPositionFree(p.x,p.z,.42,boxes,people),JSON.stringify(p));
  const step=.4,key=(x,z)=>Math.round(x/step)+','+Math.round(z/step),a=d.CASTLES_ARRIVAL;
  const seen=new Set([key(a.x,a.z)]),queue=[[a.x,a.z]];
  while(queue.length){
    const [x,z]=queue.pop();
    for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
      const nx=x+dx,nz=z+dz,k=key(nx,nz);
      if(seen.has(k)||!terrain.isPositionFree(nx,nz,.42,boxes,people))continue;
      seen.add(k);queue.push([nx,nz]);
    }
  }
  const near=(x,z,r)=>{for(let a=0;a<6.3;a+=.3)for(let d=.9;d<=r;d+=.3)if(seen.has(key(x+Math.cos(a)*d,z+Math.sin(a)*d)))return true;return false;};
  const zones=['feathergate','marble-spans','rime-gardens','loft-hall'];
  const folk=map.npcs.filter(n=>zones.includes(n.zone));
  assert.ok(folk.length>=18,String(folk.length));
  for(const s of [...folk,...d.CASTLES_SIGNS,...d.CASTLES_PATCHES])assert.ok(near(s.x,s.z,2.2),s.id+' cannot be reached');
  for(const n of folk)assert.ok(n.z<-2250,n.id);
  // between the rocks there is only air: the bridges are the only way over
  for(const [x,z] of [[-15,-30],[15,-8],[-34,0],[34,0],[-14,-34],[14,-34],[-24,-78],[24,-78]])assert.equal(terrain.isWithinWalkableZones(x,-2500+z),false,'open air '+x+','+z);
  // the goats have their bodies, and they are nobody's creatures
  const {FOLK}=await load('data/folk');
  for(const n of folk)if(n.folk)assert.ok(FOLK[n.folk],n.folk);
  assert.ok(folk.filter(n=>n.folk).length>=10);
  // no way in or out on foot
  for(let z=-2700;z<-2130;z+=4)if(z<-2612||z>-2454)for(const x of [-60,0,60])assert.equal(terrain.isWithinWalkableZones(x,z),false,'walkable '+x+','+z);
  // every family of the castle starts in its grass
  const kinds=new Set(d.CASTLES_PATCHES.flatMap(p=>p.encounters.map(e=>e.speciesId)));
  for(const id of ['crestling','rimelet','ermlet','whispup'])assert.ok(kinds.has(id),id);
  // Tilda: each meeting after the one before, and stronger
  const tilda=['tilda-spans','tilda-gardens','tilda-hall'].map(id=>map.npcs.find(n=>n.id===id));
  assert.deepEqual(tilda.map(n=>n.requiresDefeated),[undefined,'tilda-spans','tilda-gardens']);
  const top=tilda.map(n=>Math.max(...n.party.map(m=>m.level)));
  assert.ok(top[0]<top[1]&&top[1]<top[2]);
  // the valley's own story does not wait for the goats
  for(const n of folk)assert.ok(!j.JOURNEY_TRAINER_IDS.includes(n.id),n.id);
  const capriola=map.npcs.find(n=>n.id==='warden-capriola');
  const ctx=trainer(capriola);
  assert.equal(ctx.enemyParty.at(-1).speciesId,map.npcs.find(n=>n.id==='warden-capriola').party.at(-1).speciesId);
  oneHitLeft(ctx.enemyParty);
  const b=fight(ctx);
  b.send('all');
  b.advance(60);await b.finish();
  assert.equal(b.result.outcome,'win');
  assert.ok(st.badges.includes('Feather Crest'));
});

test('Umber Hollow: Dibble lets the bucket down after the Crater Crest, every place can be walked to, nobody walks on the lake, Nico is met three times in order, Barnaby gives the eleventh crest',async()=>{
  const terrain=await load('world/terrain');
  const j=await load('systems/journey');
  const d=await load('data/hollow');
  const land=await load('world/hollow/land');
  const st=reset(3);
  st.badges=['Stone Crest','Tide Crest','Ember Crest','Sun Crest','Pearl Crest','Jade Crest','Brass Crest'];assert.equal(j.hollowOpen(st),false);
  st.badges=['Stone Crest','Tide Crest','Ember Crest','Sun Crest','Pearl Crest','Jade Crest','Brass Crest','Crater Crest'];assert.equal(j.hollowOpen(st),true);
  const boxes=terrain.buildStaticAabbColliders();
  const people=map.npcs.map(n=>({id:n.id,x:n.x,z:n.z,radius:.55}));
  for(const p of [d.HOLLOW_ARRIVAL,d.MOLEHILL_LANDING])assert.ok(terrain.isPositionFree(p.x,p.z,.42,boxes,people),JSON.stringify(p));
  const step=.4,key=(x,z)=>Math.round(x/step)+','+Math.round(z/step),a=d.HOLLOW_ARRIVAL;
  const seen=new Set([key(a.x,a.z)]),queue=[[a.x,a.z]];
  while(queue.length){
    const [x,z]=queue.pop();
    for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
      const nx=x+dx,nz=z+dz,k=key(nx,nz);
      if(seen.has(k)||!terrain.isPositionFree(nx,nz,.42,boxes,people))continue;
      seen.add(k);queue.push([nx,nz]);
    }
  }
  const near=(x,z,r)=>{for(let a=0;a<6.3;a+=.3)for(let d=.9;d<=r;d+=.3)if(seen.has(key(x+Math.cos(a)*d,z+Math.sin(a)*d)))return true;return false;};
  const zones=['diggleby','toadstool-wood','stillmere','ring-hall'];
  const folk=map.npcs.filter(n=>zones.includes(n.zone));
  assert.ok(folk.length>=18);
  for(const s of [...folk,...d.HOLLOW_SIGNS,...d.HOLLOW_PATCHES])assert.ok(near(s.x,s.z,2.2),s.id+' cannot be reached');
  for(const n of folk)assert.ok(n.z<-1750,n.id);
  // the black lake is only crossed on the planks
  for(const k of seen){const [x,z]=k.split(',').map(v=>v*step);assert.ok(land.lakeAt(x,z)>-.3||land.awayFromPaths(x,z)<=.05,'on the lake '+x+','+z);}
  // the moles have their bodies, and they are nobody's creatures
  const {FOLK}=await load('data/folk');
  for(const n of folk)if(n.folk)assert.ok(FOLK[n.folk],n.folk);
  assert.ok(folk.filter(n=>n.folk).length>=10);
  // no way in or out on foot
  for(let z=-1930;z<-1640;z+=4)for(const x of [-60,0,60])assert.equal(terrain.isWithinWalkableZones(x,z),false,'walkable '+x+','+z);
  // every family of the hollow starts in its grass
  const kinds=new Set(d.HOLLOW_PATCHES.flatMap(p=>p.encounters.map(e=>e.speciesId)));
  for(const id of ['pincap','badgit','plipus','lampin'])assert.ok(kinds.has(id),id);
  // Nico: each meeting after the one before, and stronger
  const nico=['nico-wood','nico-lake','nico-ring'].map(id=>map.npcs.find(n=>n.id===id));
  assert.deepEqual(nico.map(n=>n.requiresDefeated),[undefined,'nico-wood','nico-lake']);
  const top=nico.map(n=>Math.max(...n.party.map(m=>m.level)));
  assert.ok(top[0]<top[1]&&top[1]<top[2]);
  // the valley's own story does not wait for the moles
  for(const n of folk)assert.ok(!j.JOURNEY_TRAINER_IDS.includes(n.id),n.id);
  const barnaby=map.npcs.find(n=>n.id==='warden-barnaby');
  const ctx=trainer(barnaby);
  assert.equal(ctx.enemyParty.at(-1).speciesId,map.npcs.find(n=>n.id==='warden-barnaby').party.at(-1).speciesId);
  oneHitLeft(ctx.enemyParty);
  const b=fight(ctx);
  b.send('all');
  b.advance(60);await b.finish();
  assert.equal(b.result.outcome,'win');
  assert.ok(st.badges.includes('Truffle Crest'));
});

test('Mount Mumble: Bruna leads through the lava tube after the Brass Crest, every place can be walked to, nobody walks on lava, Vika is met three times in order, Brann gives the tenth crest',async()=>{
  const terrain=await load('world/terrain');
  const j=await load('systems/journey');
  const d=await load('data/volcano');
  const land=await load('world/volcano/land');
  const st=reset(3);
  st.badges=['Stone Crest','Tide Crest','Ember Crest','Sun Crest','Pearl Crest','Jade Crest'];assert.equal(j.volcanoOpen(st),false);
  st.badges=['Stone Crest','Tide Crest','Ember Crest','Sun Crest','Pearl Crest','Jade Crest','Brass Crest'];assert.equal(j.volcanoOpen(st),true);
  const boxes=terrain.buildStaticAabbColliders();
  const people=map.npcs.map(n=>({id:n.id,x:n.x,z:n.z,radius:.55}));
  for(const p of [d.VOLCANO_ARRIVAL,d.PASS_LANDING])assert.ok(terrain.isPositionFree(p.x,p.z,.42,boxes,people),JSON.stringify(p));
  const step=.4,key=(x,z)=>Math.round(x/step)+','+Math.round(z/step),a=d.VOLCANO_ARRIVAL;
  const seen=new Set([key(a.x,a.z)]),queue=[[a.x,a.z]];
  while(queue.length){
    const [x,z]=queue.pop();
    for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
      const nx=x+dx,nz=z+dz,k=key(nx,nz);
      if(seen.has(k)||!terrain.isPositionFree(nx,nz,.42,boxes,people))continue;
      seen.add(k);queue.push([nx,nz]);
    }
  }
  const near=(x,z,r)=>{for(let a=0;a<6.3;a+=.3)for(let d=.9;d<=r;d+=.3)if(seen.has(key(x+Math.cos(a)*d,z+Math.sin(a)*d)))return true;return false;};
  const zones=['scoria','painted-springs','blackglass-field','crater-hall'];
  const folk=map.npcs.filter(n=>zones.includes(n.zone));
  assert.ok(folk.length>=18);
  for(const s of [...folk,...d.VOLCANO_SIGNS,...d.VOLCANO_PATCHES])assert.ok(near(s.x,s.z,2.2),s.id+' cannot be reached');
  for(const n of folk)assert.ok(n.z<-1250,n.id);
  // the melt stays out of reach, except over the bridges
  for(const k of seen){const [x,z]=k.split(',').map(v=>v*step);assert.ok(land.awayFromPaths(x,z)<=.05&&(land.riverAt(x,z).d>0||land.onBridge(x,z))&&Math.hypot(x-d.GLASS_POOL.x,z-d.GLASS_POOL.z)>d.GLASS_POOL.r,'on lava '+x+','+z);}
  // no way in or out on foot
  for(let z=-1420;z<-1120;z+=4)for(const x of [-60,0,60])assert.equal(terrain.isWithinWalkableZones(x,z),false,'walkable '+x+','+z);
  // every family of the mountain starts in its grass, one of them only at night
  const kinds=new Set(d.VOLCANO_PATCHES.flatMap(p=>p.encounters.map(e=>e.speciesId)));
  for(const id of ['capybub','smolotl','pumiglet','pebblamb'])assert.ok(kinds.has(id),id);
  // Vika: each meeting after the one before, and stronger
  const vika=['vika-springs','vika-glass','vika-crater'].map(id=>map.npcs.find(n=>n.id===id));
  assert.deepEqual(vika.map(n=>n.requiresDefeated),[undefined,'vika-springs','vika-glass']);
  const top=vika.map(n=>Math.max(...n.party.map(m=>m.level)));
  assert.ok(top[0]<top[1]&&top[1]<top[2]);
  // the valley's own story does not wait for the mountain
  for(const n of folk)assert.ok(!j.JOURNEY_TRAINER_IDS.includes(n.id),n.id);
  const brann=map.npcs.find(n=>n.id==='warden-brann');
  const ctx=trainer(brann);
  assert.equal(ctx.enemyParty.at(-1).speciesId,map.npcs.find(n=>n.id==='warden-brann').party.at(-1).speciesId);
  oneHitLeft(ctx.enemyParty);
  const b=fight(ctx);
  b.send('all');
  b.advance(60);await b.finish();
  assert.equal(b.result.outcome,'win');
  assert.ok(st.badges.includes('Crater Crest'));
});

test('the Winding Vale: Dot drives the train after the Jade Crest, every place can be walked to, Felix is met three times in order, Horatia gives the ninth crest',async()=>{
  const terrain=await load('world/terrain');
  const j=await load('systems/journey');
  const d=await load('data/clockwork');
  const st=reset(3);
  st.badges=['Stone Crest','Tide Crest','Ember Crest','Sun Crest','Pearl Crest'];assert.equal(j.valeOpen(st),false);
  st.badges=['Stone Crest','Tide Crest','Ember Crest','Sun Crest','Pearl Crest','Jade Crest'];assert.equal(j.valeOpen(st),true);
  const boxes=terrain.buildStaticAabbColliders();
  const people=map.npcs.map(n=>({id:n.id,x:n.x,z:n.z,radius:.55}));
  for(const p of [d.VALE_ARRIVAL,d.HALT_LANDING])assert.ok(terrain.isPositionFree(p.x,p.z,.42,boxes,people),JSON.stringify(p));
  const step=.4,key=(x,z)=>Math.round(x/step)+','+Math.round(z/step),a=d.VALE_ARRIVAL;
  const seen=new Set([key(a.x,a.z)]),queue=[[a.x,a.z]];
  while(queue.length){
    const [x,z]=queue.pop();
    for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
      const nx=x+dx,nz=z+dz,k=key(nx,nz);
      if(seen.has(k)||!terrain.isPositionFree(nx,nz,.42,boxes,people))continue;
      seen.add(k);queue.push([nx,nz]);
    }
  }
  const near=(x,z,r)=>{for(let a=0;a<6.3;a+=.3)for(let d=.9;d<=r;d+=.3)if(seen.has(key(x+Math.cos(a)*d,z+Math.sin(a)*d)))return true;return false;};
  const zones=['tickerby','cogwheel-fields','old-foundry','hall-of-hours'];
  const folk=map.npcs.filter(n=>zones.includes(n.zone));
  assert.ok(folk.length>=18);
  for(const s of [...folk,...d.VALE_SIGNS,...d.VALE_PATCHES])assert.ok(near(s.x,s.z,2.2),s.id+' cannot be reached');
  for(const n of folk)assert.ok(n.z<-750,n.id);
  // no way in or out on foot
  for(let z=-944;z<-616;z+=4)for(const x of [-60,0,60])assert.equal(terrain.isWithinWalkableZones(x,z),false,'walkable '+x+','+z);
  // every family of the vale starts in its grass, one of them only at night
  const kinds=new Set(d.VALE_PATCHES.flatMap(p=>p.encounters.map(e=>e.speciesId)));
  for(const id of ['tincub','ohmlet','chugling','tickoo'])assert.ok(kinds.has(id),id);
  // Felix: each meeting after the one before, and stronger
  const felix=['felix-fields','felix-foundry','felix-hall'].map(id=>map.npcs.find(n=>n.id===id));
  assert.deepEqual(felix.map(n=>n.requiresDefeated),[undefined,'felix-fields','felix-foundry']);
  const top=felix.map(n=>Math.max(...n.party.map(m=>m.level)));
  assert.ok(top[0]<top[1]&&top[1]<top[2]);
  // the valley's own story does not wait for the vale
  for(const n of folk)assert.ok(!j.JOURNEY_TRAINER_IDS.includes(n.id),n.id);
  const horatia=map.npcs.find(n=>n.id==='warden-horatia');
  const ctx=trainer(horatia);
  assert.equal(ctx.enemyParty.at(-1).speciesId,map.npcs.find(n=>n.id==='warden-horatia').party.at(-1).speciesId);
  oneHitLeft(ctx.enemyParty);
  const b=fight(ctx);
  b.send('all');
  b.advance(60);await b.finish();
  assert.equal(b.result.outcome,'win');
  assert.ok(st.badges.includes('Brass Crest'));
});

test('the Emerald Deep: Wren leads the way after the Pearl Crest, every place can be walked to, Juno is met three times in order, Kapok gives the eighth crest',async()=>{
  const terrain=await load('world/terrain');
  const j=await load('systems/journey');
  const d=await load('data/jungle');
  const st=reset(3);
  st.badges=['Stone Crest','Tide Crest','Ember Crest','Sun Crest'];assert.equal(j.jungleOpen(st),false);
  st.badges=['Stone Crest','Tide Crest','Ember Crest','Sun Crest','Pearl Crest'];assert.equal(j.jungleOpen(st),true);
  const boxes=terrain.buildStaticAabbColliders();
  const people=map.npcs.map(n=>({id:n.id,x:n.x,z:n.z,radius:.55}));
  for(const p of [d.JUNGLE_ARRIVAL,d.FOREST_LANDING])assert.ok(terrain.isPositionFree(p.x,p.z,.42,boxes,people),JSON.stringify(p));
  const step=.4,key=(x,z)=>Math.round(x/step)+','+Math.round(z/step),a=d.JUNGLE_ARRIVAL;
  const seen=new Set([key(a.x,a.z)]),queue=[[a.x,a.z]];
  while(queue.length){
    const [x,z]=queue.pop();
    for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
      const nx=x+dx,nz=z+dz,k=key(nx,nz);
      if(seen.has(k)||!terrain.isPositionFree(nx,nz,.42,boxes,people))continue;
      seen.add(k);queue.push([nx,nz]);
    }
  }
  const near=(x,z,r)=>{for(let a=0;a<6.3;a+=.3)for(let d=.9;d<=r;d+=.3)if(seen.has(key(x+Math.cos(a)*d,z+Math.sin(a)*d)))return true;return false;};
  const zones=['lianaford','emerald-tangle','root-court','heartwood-hall'];
  const folk=map.npcs.filter(n=>zones.includes(n.zone));
  assert.ok(folk.length>=18);
  for(const s of [...folk,...d.JUNGLE_SIGNS,...d.JUNGLE_PATCHES])assert.ok(near(s.x,s.z,2.2),s.id+' cannot be reached');
  for(const n of folk)assert.ok(n.z<-330,n.id);
  // no way in or out on foot
  for(let z=-432;z<-200;z+=4)for(const x of [-50,0,40])assert.equal(terrain.isWithinWalkableZones(x,z),false,'walkable '+x+','+z);
  // every family of the jungle starts in its grass, one of them only at night
  const kinds=new Set(d.JUNGLE_PATCHES.flatMap(p=>p.encounters.map(e=>e.speciesId)));
  for(const id of ['nibseed','trumpip','glidgit','swivlet'])assert.ok(kinds.has(id),id);
  // Juno: each meeting after the one before, and stronger
  const juno=['juno-trail','juno-court','juno-gate'].map(id=>map.npcs.find(n=>n.id===id));
  assert.deepEqual(juno.map(n=>n.requiresDefeated),[undefined,'juno-trail','juno-court']);
  const top=juno.map(n=>Math.max(...n.party.map(m=>m.level)));
  assert.ok(top[0]<top[1]&&top[1]<top[2]);
  // the valley's own story does not wait for the jungle
  for(const n of folk)assert.ok(!j.JOURNEY_TRAINER_IDS.includes(n.id),n.id);
  const kapok=map.npcs.find(n=>n.id==='warden-kapok');
  const ctx=trainer(kapok);
  assert.equal(ctx.enemyParty.at(-1).speciesId,map.npcs.find(n=>n.id==='warden-kapok').party.at(-1).speciesId);
  oneHitLeft(ctx.enemyParty);
  const b=fight(ctx);
  b.send('all');
  b.advance(60);await b.finish();
  assert.equal(b.result.outcome,'win');
  assert.ok(st.badges.includes('Jade Crest'));
});

test('the Coral Isles: Lani sails after the Sun Crest, every place can be walked to, Rio is met three times in order, Marisol gives the seventh crest',async()=>{
  const terrain=await load('world/terrain');
  const j=await load('systems/journey');
  const d=await load('data/isles');
  const st=reset(3);
  st.badges=['Stone Crest','Tide Crest','Ember Crest'];assert.equal(j.islesOpen(st),false);
  st.badges=['Stone Crest','Tide Crest','Ember Crest','Sun Crest'];assert.equal(j.islesOpen(st),true);
  const boxes=terrain.buildStaticAabbColliders();
  const people=map.npcs.map(n=>({id:n.id,x:n.x,z:n.z,radius:.55}));
  for(const p of [d.ISLES_ARRIVAL,d.TIDEWATER_LANDING])assert.ok(terrain.isPositionFree(p.x,p.z,.42,boxes,people),JSON.stringify(p));
  const step=.4,key=(x,z)=>Math.round(x/step)+','+Math.round(z/step),a=d.ISLES_ARRIVAL;
  const seen=new Set([key(a.x,a.z)]),queue=[[a.x,a.z]];
  while(queue.length){
    const [x,z]=queue.pop();
    for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
      const nx=x+dx,nz=z+dz,k=key(nx,nz);
      if(seen.has(k)||!terrain.isPositionFree(nx,nz,.42,boxes,people))continue;
      seen.add(k);queue.push([nx,nz]);
    }
  }
  const near=(x,z,r)=>{for(let a=0;a<6.3;a+=.3)for(let d=.9;d<=r;d+=.3)if(seen.has(key(x+Math.cos(a)*d,z+Math.sin(a)*d)))return true;return false;};
  const zones=['coralhaven','palm-shallows','whisper-grotto','pearl-hall'];
  const folk=map.npcs.filter(n=>zones.includes(n.zone));
  assert.ok(folk.length>=18);
  for(const s of [...folk,...d.ISLES_SIGNS,...d.ISLES_PATCHES])assert.ok(near(s.x,s.z,2.2),s.id+' cannot be reached');
  for(const n of folk)assert.ok(n.x<-300,n.id);
  // no way in or out on foot
  for(let x=-340;x<-120;x+=4)for(const z of [-50,0,40])assert.equal(terrain.isWithinWalkableZones(x,z),false,'walkable '+x+','+z);
  // every family of the isles starts in its grass, one of them only at night
  const kinds=new Set(d.ISLES_PATCHES.flatMap(p=>p.encounters.map(e=>e.speciesId)));
  for(const id of ['atollet','pincrit','pipuff','blinkjel'])assert.ok(kinds.has(id),id);
  // Rio: each meeting after the one before, and stronger
  const rio=['rio-beach','rio-grotto','rio-gate'].map(id=>map.npcs.find(n=>n.id===id));
  assert.deepEqual(rio.map(n=>n.requiresDefeated),[undefined,'rio-beach','rio-grotto']);
  const top=rio.map(n=>Math.max(...n.party.map(m=>m.level)));
  assert.ok(top[0]<top[1]&&top[1]<top[2]);
  // the valley's own story does not wait for the isles
  for(const n of folk)assert.ok(!j.JOURNEY_TRAINER_IDS.includes(n.id),n.id);
  const marisol=map.npcs.find(n=>n.id==='warden-marisol');
  const ctx=trainer(marisol);
  assert.equal(ctx.enemyParty.at(-1).speciesId,map.npcs.find(n=>n.id==='warden-marisol').party.at(-1).speciesId);
  oneHitLeft(ctx.enemyParty);
  const b=fight(ctx);
  b.send('all');
  b.advance(60);await b.finish();
  assert.equal(b.result.outcome,'win');
  assert.ok(st.badges.includes('Pearl Crest'));
});

test('the desert: the caravan rolls after the Ember Crest, every place can be walked to, Zuri is met three times in order, Azhar gives the sixth crest',async()=>{
  const terrain=await load('world/terrain');
  const j=await load('systems/journey');
  const d=await load('data/desert');
  const st=reset(3);
  st.badges=['Stone Crest','Tide Crest'];assert.equal(j.desertOpen(st),false);
  st.badges=['Stone Crest','Tide Crest','Ember Crest'];assert.equal(j.desertOpen(st),true);
  const boxes=terrain.buildStaticAabbColliders();
  const people=map.npcs.map(n=>({id:n.id,x:n.x,z:n.z,radius:.55}));
  for(const p of [d.DESERT_ARRIVAL,d.CROSSROADS_STOP])assert.ok(terrain.isPositionFree(p.x,p.z,.42,boxes,people),JSON.stringify(p));
  const step=.4,key=(x,z)=>Math.round(x/step)+','+Math.round(z/step),a=d.DESERT_ARRIVAL;
  const seen=new Set([key(a.x,a.z)]),queue=[[a.x,a.z]];
  while(queue.length){
    const [x,z]=queue.pop();
    for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
      const nx=x+dx,nz=z+dz,k=key(nx,nz);
      if(seen.has(k)||!terrain.isPositionFree(nx,nz,.42,boxes,people))continue;
      seen.add(k);queue.push([nx,nz]);
    }
  }
  const near=(x,z,r)=>{for(let a=0;a<6.3;a+=.3)for(let d=.9;d<=r;d+=.3)if(seen.has(key(x+Math.cos(a)*d,z+Math.sin(a)*d)))return true;return false;};
  const zones=['sunwell-oasis','amber-dunes','echo-canyon','sun-hall'];
  const folk=map.npcs.filter(n=>zones.includes(n.zone));
  assert.ok(folk.length>=19);
  for(const s of [...folk,...d.DESERT_SIGNS,...d.DESERT_PATCHES])assert.ok(near(s.x,s.z,2.2),s.id+' cannot be reached');
  for(const n of folk)assert.ok(n.x>300,n.id);
  // no way in or out on foot
  for(let x=120;x<340;x+=4)for(const z of [-50,0,40])assert.equal(terrain.isWithinWalkableZones(x,z),false,'walkable '+x+','+z);
  // every family of the desert starts in its grass, one of them only at night
  const kinds=new Set(d.DESERT_PATCHES.flatMap(p=>p.encounters.map(e=>e.speciesId)));
  for(const id of ['dunekit','scutlet','toastail','hexlet'])assert.ok(kinds.has(id),id);
  // Zuri: each meeting after the one before, and stronger
  const zuri=['zuri-dunes','zuri-canyon','zuri-gate'].map(id=>map.npcs.find(n=>n.id===id));
  assert.deepEqual(zuri.map(n=>n.requiresDefeated),[undefined,'zuri-dunes','zuri-canyon']);
  const top=zuri.map(n=>Math.max(...n.party.map(m=>m.level)));
  assert.ok(top[0]<top[1]&&top[1]<top[2]);
  // the valley's own story does not wait for the desert
  for(const n of folk)assert.ok(!j.JOURNEY_TRAINER_IDS.includes(n.id),n.id);
  const azhar=map.npcs.find(n=>n.id==='warden-azhar');
  const ctx=trainer(azhar);
  assert.equal(ctx.enemyParty.at(-1).speciesId,'mirathane');
  oneHitLeft(ctx.enemyParty);
  const b=fight(ctx);
  b.send('all');
  b.advance(60);await b.finish();
  assert.equal(b.result.outcome,'win');
  assert.ok(st.badges.includes('Sun Crest'));
});

test('trainers send one, then two, then three creatures at once; the player has three on the field at most, picks a target, and only two attack together',async()=>{
  const {styleOf,sizeOnField,STYLE_MOVES}=await load('systems/trainerTeams');
  const npc=id=>map.npcs.find(n=>n.id===id);
  let st=reset(6);
  assert.equal(trainer(npc('youngster-leo')).onField,1);
  assert.equal(trainer(npc('hiker-bram')).onField,2);
  const ctx=trainer(npc('warden-vesna'));
  assert.equal(ctx.onField,3);
  assert.ok(STYLE_MOVES[ctx.style]);
  assert.notEqual(styleOf('warden-vesna',1),styleOf('warden-vesna',2)); // a rematch is fought in another manner
  assert.equal(sizeOnField(ctx.enemyParty,true,1),1); // never more than the player can answer with
  // strong enough to stand for a while
  for(const m of [...st.party,...ctx.enemyParty]){m.maxHp=m.currentHp=1e6}
  const b=fight(ctx);b.advance(1.5);
  const rivals=()=>b.v.tags.filter(t=>t.role==='trainer');
  assert.equal(rivals().length,3);assert.equal(b.v.others.length,2);
  assert.equal(b.v.active.length,3); // partners answer by themselves
  b.send('all');b.advance(1);assert.equal(b.v.active.length,3);
  // sending a fourth one brings the one in command back
  const back=b.v.selected;
  b.send('party:4');b.advance(1);
  assert.equal(b.v.active.length,3);assert.ok(!b.v.active.includes(back));
  // choosing whom to attack
  const first=b.v.enemy;
  b.send('target');b.advance(.05);assert.notEqual(b.v.enemy,first);
  b.send('target:'+first.uid);b.advance(.05);assert.equal(b.v.enemy,first);
  // turns: never more than two wind up a blow at the same time, and yet everybody gets to act
  let peak=0,helped=false;
  const marks=()=>b.scene.children.filter(g=>g.visible&&g.rotation.x===-Math.PI/2&&g.children.length===2).length;
  for(let i=0;i<1200;i++){b.advance(.05);peak=Math.max(peak,marks());helped||=rivals().filter(t=>t.effects.some(e=>!e.bad)).length===3}
  assert.equal(peak,2);
  assert.ok(helped,'their support reaches the whole team');
  // a fallen one is replaced from the bench until nobody is left
  oneHitLeft(ctx.enemyParty);
  b.advance(60);await b.finish();
  assert.equal(b.result.outcome,'win');assert.ok(ctx.enemyParty.every(m=>!m.currentHp));
});
