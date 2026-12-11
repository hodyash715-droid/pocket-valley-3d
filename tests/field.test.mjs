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
const {CREATURE_LIST,STARTER_IDS,getEvolutionFamily:family,getFormAtLevel:formAt} = await load('data/creatures');
const {encountersFor} = await load('systems/fieldGuide');
const {techniques} = await load('battle/fieldRules');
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
  return {get v(){return view},send,field,done,cards,get result(){return result},
    // Plays out the end of a battle, pressing "continue" on every evolution card.
    async finish(){for(let i=0;i<200&&!result;i++){this.advance(.5);send('confirm');await Promise.resolve()}await done},
    advance(seconds){for(let i=0;i<Math.round(seconds*20);i++)battle.update(.05,i*.05)}};
}

test('six partners, one manual, independent cooldowns, pause and recall',()=>{
  reset(6);
  const b=fight(wild('granitox',40));
  b.advance(.5);
  assert.deepEqual(b.v.remaining,[0,0,0,0]);
  b.send('move:2');b.advance(.1);
  assert.ok(b.v.remaining[2]>0);
  b.send('all');b.advance(1.2);assert.equal(b.v.active.length,6);
  let remaining=b.v.remaining[2];
  assert.ok(remaining>0);
  b.send('next');assert.equal(b.v.selected.speciesId,'aquashell');
  b.send('party:0');assert.equal(b.v.remaining[2],remaining);
  b.send('pause');b.advance(3);assert.equal(b.v.remaining[2],remaining);
  b.send('pause');b.send('recall');assert.equal(b.v.active.length,5);
  b.send('party:0');b.advance(.6);remaining-=.6;
  assert.ok(Math.abs(b.v.remaining[2]-remaining)<1e-6);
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
  for(const m of ctx.enemyParty)m.currentHp=1;
  const b=fight(ctx);
  b.send('item:super-orb');b.send('run');b.send('all');
  b.advance(40);await b.done;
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
  assert.deepEqual(family('emberkit').map(sp=>sp.id),['emberkit','pyrodrake','solardrake']);
  assert.equal(formAt('emberkit',9),'emberkit');
  assert.equal(formAt('emberkit',27),'solardrake');
  // A partner that is long overdue climbs both stages, one ceremony after the other
  lead.level=24;
  let b=fight(wild('acornip',2));b.send('run');await b.finish();
  assert.equal(lead.speciesId,'solardrake');
  assert.deepEqual(b.cards.map(c=>c.toName),['Pyrodrake','Solardrake']);
  assert.ok(lead.moves.some(m=>m.moveId==='sunfall'));
  assert.equal(b.cards[1].next,'This is its final form');
  assert.ok(st.caughtSpecies.includes('solardrake'));
  // Nothing left to evolve: the next battle ends without a ceremony
  b=fight(wild('acornip',2));b.send('run');await b.finish();
  assert.equal(b.cards.length,0);
});

test('learning a fifth move replaces the weakest one, never the newest',()=>{
  reset(1);const m=mon('emberkit',9);
  assert.deepEqual(m.moves.map(x=>x.moveId),['scratch','growl','ember','quick-attack']);
  store.getState().party=[m];
  store.grantXp(m,m.nextLevelXp);
  assert.equal(m.level,10);
  assert.deepEqual(m.moves.map(x=>x.moveId),['scratch','flame-burst','ember','quick-attack']);
});

test('every species is reachable and has four techniques',()=>{
  for(const initial of STARTER_IDS){
    const ids=new Set([initial]);
    for(const patch of map.grassPatches){
      assert.deepEqual(encountersFor(patch,false),patch.encounters);
      for(const e of encountersFor(patch,true))ids.add(e.speciesId);
    }
    for(const n of map.npcs)if(n.role==='legend')ids.add('nimbuluma');
    for(const sp of CREATURE_LIST)if(ids.has(sp.id)&&sp.evolvesTo)ids.add(sp.evolvesTo);
    assert.deepEqual(CREATURE_LIST.filter(sp=>!ids.has(sp.id)).map(sp=>sp.id),[]);
  }
  for(const sp of CREATURE_LIST)assert.equal(new Set(techniques(mon(sp.id,2)).map(m=>m.id)).size,4);
});

test('every catchable creature belongs to a family of three stages, each stage stronger and later than the last',()=>{
  for(const sp of CREATURE_LIST){
    if(sp.id==='nimbuluma'){assert.equal(family(sp.id).length,1);continue;}
    const f=family(sp.id);
    assert.equal(f.length,3,sp.id);
    const total=(x)=>x.baseStats.hp+x.baseStats.atk+x.baseStats.def+x.baseStats.spd;
    assert.ok(total(f[0])<total(f[1])&&total(f[1])<total(f[2]),sp.id+' stats');
    assert.ok(f[0].evolveLevel<f[1].evolveLevel,sp.id+' levels');
    assert.equal(f[2].evolvesTo,undefined);
    // the last stage learns something at the level it arrives
    assert.ok(f[2].learnset.some(l=>l.level===f[1].evolveLevel),sp.id+' final move');
  }
  assert.equal(new Set(CREATURE_LIST.map(sp=>sp.dexNumber)).size,CREATURE_LIST.length);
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
