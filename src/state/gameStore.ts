import { getSpecies } from '../data/creatures';
import { getMove } from '../data/moves';
import { choosePath, formIndex, pickSkill, resetSkills, swapSkill, treeOf, type SkillRow } from '../systems/skills';
import { WORLD_LAYOUT } from '../data/worldLayout';
import type {
  BattleContext,
  CameraMode,
  CreatureInstance,
  EvolutionEvent,
  GameMode,
  GameState,
  ItemId,
  SaveData,
  StatBlock,
  StatGainSummary,
  ZoneId,
} from '../types/game';

const SAVE_KEY = 'pocket-valley-3d-save-v1';
const SAVE_VERSION = 1;

let uidCounter = 1;

export function computeStats(speciesId: string, level: number): StatBlock {
  const sp = getSpecies(speciesId);
  const hp = Math.floor(((sp.baseStats.hp * 2 * level) / 55) + level + 12);
  const atk = Math.floor(((sp.baseStats.atk * 2 * level) / 55) + 6);
  const def = Math.floor(((sp.baseStats.def * 2 * level) / 55) + 6);
  const spd = Math.floor(((sp.baseStats.spd * 2 * level) / 55) + 6);
  return { hp, atk, def, spd };
}

/**
 * Adds a move. With four moves known, the new one takes the place of the weakest (status moves first),
 * and is skipped when it would be the weakest itself.
 */
export function teachMove(creature: CreatureInstance, moveId: string): boolean {
  const def = getMove(moveId);
  if (creature.moves.some((m) => m.moveId === def.id)) return false;
  const slot = { moveId: def.id, pp: def.maxPp, maxPp: def.maxPp };
  if (creature.moves.length < 4) {
    creature.moves.push(slot);
    return true;
  }
  let weakest = 0;
  creature.moves.forEach((m, i) => {
    if (getMove(m.moveId).power < getMove(creature.moves[weakest].moveId).power) weakest = i;
  });
  if (getMove(creature.moves[weakest].moveId).power > def.power) return false;
  creature.moves[weakest] = slot;
  return true;
}

/** Generous nostalgic XP curve so players hit Lv. 8 evolution within 10–15 minutes */
export function xpForNextLevel(level: number): number {
  return Math.floor(28 + level * level * 7.5);
}

export function createCreatureInstance(speciesId: string, level: number): CreatureInstance {
  const sp = getSpecies(speciesId);
  const stats = computeStats(speciesId, level);
  const learned = sp.learnset
    .filter((entry) => entry.level <= level)
    .slice(-4)
    .map((entry) => {
      const m = getMove(entry.moveId);
      return { moveId: m.id, pp: m.maxPp, maxPp: m.maxPp };
    });

  if (learned.length === 0) {
    const tackle = getMove('tackle');
    learned.push({ moveId: tackle.id, pp: tackle.maxPp, maxPp: tackle.maxPp });
  }

  const mon: CreatureInstance = {
    uid: `mon_${Date.now().toString(36)}_${uidCounter++}`,
    speciesId,
    level,
    xp: 0,
    nextLevelXp: xpForNextLevel(level),
    currentHp: stats.hp,
    maxHp: stats.hp,
    stats,
    moves: learned,
  };
  if (treeOf(speciesId)) {
    mon.skills = { picks: [] };
    choosePath(mon);
  }
  return mon;
}

export function createDefaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    playerPos: { ...WORLD_LAYOUT.playerSpawn },
    playerFacing: 0,
    currentZone: 'starter-town',
    starterChosen: false,
    starterSpeciesId: null,
    rivalDefeated: false,
    defeatedTrainers: [],
    badges: [],
    coins: 500,
    party: [],
    storage: [],
    inventory: {
      'capture-orb': 6,
      'super-orb': 1,
      potion: 4,
      'super-potion': 0,
      'growth-drop': 0,
      'growth-elixir': 0,
      'fresh-start': 0,
    },
    seenSpecies: [],
    caughtSpecies: [],
    retroFilter: false,
    cameraMode: 'third-person',
    playTimeSeconds: 0,
    questsTaken: [],
    questsDone: [],
    knowsSkills: true,
  };
}

type StateListener = (state: GameState) => void;

class GameStore {
  private state: GameState;
  private practice = false;
  private listeners = new Set<StateListener>();

  constructor() {
    this.state = {
      ...createDefaultSave(),
      mode: 'title',
      activeBattle: null,
      pendingEvolution: null,
    };
  }

  getState(): GameState {
    return this.state;
  }

  subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  setMode(mode: GameMode): void {
    this.state.mode = mode;
    this.notify();
  }

  setCameraMode(cameraMode: CameraMode): void {
    this.state.cameraMode = cameraMode;
    this.save();
    this.notify();
  }

  toggleRetroFilter(): boolean {
    this.state.retroFilter = !this.state.retroFilter;
    this.save();
    this.notify();
    return this.state.retroFilter;
  }

  setPlayerPosition(x: number, z: number, facing: number, zone: ZoneId): void {
    this.state.playerPos.x = x;
    this.state.playerPos.z = z;
    this.state.playerFacing = facing;
    this.state.currentZone = zone;
  }

  registerSeen(speciesId: string): void {
    if (!this.state.seenSpecies.includes(speciesId)) {
      this.state.seenSpecies.push(speciesId);
      this.notify();
    }
  }

  registerCaught(speciesId: string): void {
    this.registerSeen(speciesId);
    if (!this.state.caughtSpecies.includes(speciesId)) {
      this.state.caughtSpecies.push(speciesId);
      this.notify();
    }
  }

  chooseStarter(speciesId: string): CreatureInstance {
    const starter = createCreatureInstance(speciesId, 5);
    this.state.starterChosen = true;
    this.state.starterSpeciesId = speciesId;
    this.state.party = [starter];
    this.registerCaught(speciesId);
    this.save();
    this.notify();
    return starter;
  }

  addCreature(creature: CreatureInstance): 'party' | 'storage' {
    this.registerCaught(creature.speciesId);
    // from now on the player decides: the moves it came with last until the first pick
    if (creature.skills && formIndex(creature.speciesId) > 0) delete creature.skills;
    if (this.state.party.length < 6) {
      this.state.party.push(creature);
      this.save();
      this.notify();
      return 'party';
    }
    this.state.storage.push(creature);
    this.save();
    this.notify();
    return 'storage';
  }

  swapPartyOrder(indexA: number, indexB: number): void {
    if (
      indexA < 0 ||
      indexB < 0 ||
      indexA >= this.state.party.length ||
      indexB >= this.state.party.length
    ) {
      return;
    }
    const temp = this.state.party[indexA];
    this.state.party[indexA] = this.state.party[indexB];
    this.state.party[indexB] = temp;
    this.save();
    this.notify();
  }

  // A single exchange keeps both rosters consistent even with a full party.
  moveBetweenTeams(partyIndex: number | null, boxIndex: number | null): boolean {
    const { party, storage, mode } = this.state;
    if (mode !== 'party') return false;
    if (partyIndex !== null && (!Number.isInteger(partyIndex) || !party[partyIndex])) return false;
    if (boxIndex !== null && (!Number.isInteger(boxIndex) || !storage[boxIndex])) return false;
    const next = party.slice();
    const box = storage.slice();
    if (partyIndex === null) {
      if (boxIndex === null || next.length >= 6) return false;
      next.push(box.splice(boxIndex, 1)[0]);
    } else if (boxIndex === null) {
      box.push(next.splice(partyIndex, 1)[0]);
    } else {
      [next[partyIndex], box[boxIndex]] = [box[boxIndex], next[partyIndex]];
    }
    if (!next.some(mon => mon.currentHp > 0)) return false;
    this.state.party = next;
    this.state.storage = box;
    this.save();
    this.notify();
    return true;
  }

  healAllParty(): void {
    for (const mon of this.state.party) {
      mon.currentHp = mon.maxHp;
      for (const m of mon.moves) {
        m.pp = m.maxPp;
      }
    }
    this.save();
    this.notify();
  }

  getFirstHealthyPartyIndex(): number {
    return this.state.party.findIndex((m) => m.currentHp > 0);
  }

  useItemCount(itemId: ItemId, delta: number): boolean {
    const next = (this.state.inventory[itemId] ?? 0) + delta;
    if (next < 0) return false;
    this.state.inventory[itemId] = next;
    this.save();
    this.notify();
    return true;
  }

  addCoins(amount: number): void {
    this.state.coins = Math.max(0, this.state.coins + amount);
    this.save();
    this.notify();
  }

  /**
   * Starts the next, harder journey: every trainer can be fought again (with new,
   * stronger teams), while crests, creatures, coins and quests are all kept.
   */
  startNextJourney(): number {
    const past = new Set([...(this.state.pastDefeated ?? []), ...this.state.defeatedTrainers]);
    this.state.pastDefeated = [...past];
    this.state.defeatedTrainers = [];
    this.state.journey = (this.state.journey ?? 1) + 1;
    this.save();
    this.notify();
    return this.state.journey;
  }

  markTrainerDefeated(trainerId: string): void {
    if (!this.state.defeatedTrainers.includes(trainerId)) {
      this.state.defeatedTrainers.push(trainerId);
    }
    if (trainerId === 'rival-kai') {
      this.state.rivalDefeated = true;
    }
    this.save();
    this.notify();
  }

  completeStory(): void {
    this.state.storyComplete = true;
    this.save();
    this.notify();
  }

  /** Takes on a side quest (see data/quests.ts). */
  acceptQuest(questId: string): void {
    const taken = (this.state.questsTaken ??= []);
    if (!taken.includes(questId)) taken.push(questId);
    this.save();
    this.notify();
  }

  /** Hands in a side quest: pays the reward once. */
  completeQuest(questId: string, reward: { coins: number; items?: Partial<Record<ItemId, number>> }): void {
    const done = (this.state.questsDone ??= []);
    if (done.includes(questId)) return;
    done.push(questId);
    this.state.coins += reward.coins;
    for (const [itemId, count] of Object.entries(reward.items ?? {}) as [ItemId, number][]) {
      this.state.inventory[itemId] = (this.state.inventory[itemId] ?? 0) + count;
    }
    this.save();
    this.notify();
  }

  /** Records a Champions' Cup win, hands out the prize and reopens every round for the next season. */
  winCup(roundIds: readonly string[], prize: Partial<Record<ItemId, number>>): void {
    this.state.cupWins = (this.state.cupWins ?? 0) + 1;
    this.state.defeatedTrainers = this.state.defeatedTrainers.filter((id) => !roundIds.includes(id));
    for (const [itemId, count] of Object.entries(prize) as [ItemId, number][]) {
      this.state.inventory[itemId] = (this.state.inventory[itemId] ?? 0) + count;
    }
    this.save();
    this.notify();
  }

  awardBadge(badgeName: string): void {
    if (!this.state.badges.includes(badgeName)) {
      this.state.badges.push(badgeName);
      this.save();
      this.notify();
    }
  }

  setActiveBattle(ctx: BattleContext | null): void {
    this.state.activeBattle = ctx;
    this.notify();
  }

  setPendingEvolution(evo: EvolutionEvent | null): void {
    this.state.pendingEvolution = evo;
    this.notify();
  }

  /** Grants XP to a party creature, handles level ups, move learning, and queues evolution if reached */
  grantXp(
    creature: CreatureInstance,
    amount: number
  ): { gains: StatGainSummary[]; evolution: EvolutionEvent | null } {
    const gains: StatGainSummary[] = [];
    let evolution: EvolutionEvent | null = null;
    creature.xp += amount;

    while (creature.xp >= creature.nextLevelXp && creature.level < 50) {
      creature.xp -= creature.nextLevelXp;
      const oldLevel = creature.level;
      const oldStats = { ...creature.stats };
      creature.level += 1;
      creature.nextLevelXp = xpForNextLevel(creature.level);

      const newStats = computeStats(creature.speciesId, creature.level);
      const hpGain = Math.max(1, newStats.hp - oldStats.hp);
      creature.stats = newStats;
      creature.maxHp = newStats.hp;
      creature.currentHp = Math.min(creature.maxHp, creature.currentHp + hpGain);

      const sp = getSpecies(creature.speciesId);
      let learnedMoveName: string | undefined;
      for (const entry of sp.learnset) {
        if (entry.level === creature.level) {
          const alreadyHas = creature.moves.some((m) => m.moveId === entry.moveId);
          if (!creature.skills && !alreadyHas && teachMove(creature, entry.moveId)) {
            learnedMoveName = getMove(entry.moveId).name;
          }
        }
      }

      gains.push({
        creatureName: creature.nickname ?? sp.name,
        oldLevel,
        newLevel: creature.level,
        hpGain,
        atkGain: Math.max(1, newStats.atk - oldStats.atk),
        defGain: Math.max(1, newStats.def - oldStats.def),
        spdGain: Math.max(1, newStats.spd - oldStats.spd),
        learnedMoveName,
      });

      if (sp.evolvesTo && sp.evolveLevel && creature.level >= sp.evolveLevel) {
        evolution = {
          creatureUid: creature.uid,
          fromSpeciesId: creature.speciesId,
          toSpeciesId: sp.evolvesTo,
        };
      }
    }

    if (evolution) {
      this.state.pendingEvolution = evolution;
    }
    this.save();
    this.notify();
    return { gains, evolution };
  }

  /** Completes the pending evolution on a creature */
  applyEvolution(evo: EvolutionEvent): CreatureInstance | null {
    const mon = this.state.party.find((m) => m.uid === evo.creatureUid);
    if (!mon) return null;
    const oldMax = mon.maxHp;
    mon.speciesId = evo.toSpeciesId;
    const newStats = computeStats(evo.toSpeciesId, mon.level);
    const hpBoost = Math.max(2, newStats.hp - oldMax);
    mon.stats = newStats;
    mon.maxHp = newStats.hp;
    mon.currentHp = Math.min(mon.maxHp, mon.currentHp + hpBoost);

    // The new form brings the moves only it can learn; moves it already forgot stay forgotten
    const before = new Set(getSpecies(evo.fromSpeciesId).learnset.map((entry) => entry.moveId));
    const sp = getSpecies(evo.toSpeciesId);
    if (!mon.skills) for (const entry of sp.learnset) {
      if (entry.level > mon.level || before.has(entry.moveId)) continue;
      if (!mon.moves.some((m) => m.moveId === entry.moveId)) teachMove(mon, entry.moveId);
    }

    this.registerCaught(evo.toSpeciesId);
    this.state.pendingEvolution = null;
    this.save();
    this.notify();
    return mon;
  }

  /** Takes cards of the skill tree; returns how many were taken. */
  pickSkills(mon: CreatureInstance, picks: { tier: number; row: SkillRow; id: string }[]): number {
    const taken = picks.filter((p) => pickSkill(mon, p.tier, p.row, p.id)).length;
    this.save();
    this.notify();
    return taken;
  }

  swapSkill(mon: CreatureInstance, outId: string, inId: string): boolean {
    const ok = swapSkill(mon, outId, inId);
    if (ok) this.save();
    this.notify();
    return ok;
  }

  /** Fresh Start Potion: all picks of one creature come back. */
  freshStart(mon: CreatureInstance): boolean {
    if ((this.state.inventory['fresh-start'] ?? 0) < 1 || !resetSkills(mon)) return false;
    this.useItemCount('fresh-start', -1);
    return true;
  }

  hasSaveData(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      return parsed.version === SAVE_VERSION && typeof parsed.coins === 'number';
    } catch {
      return false;
    }
  }

  save(): void {
    // A battle cannot be resumed mid-turn. Preserve its entry checkpoint
    // until rewards, evolution or recovery are all settled.
    if (this.practice || this.state.mode === 'title' || this.state.mode === 'battle' || this.state.mode === 'evolution') return;
    try {
      const payload: SaveData = {
        version: SAVE_VERSION,
        playerPos: { ...this.state.playerPos },
        playerFacing: this.state.playerFacing,
        currentZone: this.state.currentZone,
        starterChosen: this.state.starterChosen,
        starterSpeciesId: this.state.starterSpeciesId,
        rivalDefeated: this.state.rivalDefeated,
        defeatedTrainers: [...this.state.defeatedTrainers],
        badges: [...this.state.badges],
        coins: this.state.coins,
        party: this.state.party,
        storage: this.state.storage,
        inventory: { ...this.state.inventory },
        seenSpecies: [...this.state.seenSpecies],
        caughtSpecies: [...this.state.caughtSpecies],
        retroFilter: this.state.retroFilter,
        cameraMode: this.state.cameraMode,
        playTimeSeconds: this.state.playTimeSeconds,
        storyComplete: this.state.storyComplete ?? false,
        cupWins: this.state.cupWins ?? 0,
        questsTaken: [...(this.state.questsTaken ?? [])],
        questsDone: [...(this.state.questsDone ?? [])],
        timeOfDay: this.state.timeOfDay ?? 9,
        journey: this.state.journey ?? 1,
        pastDefeated: [...(this.state.pastDefeated ?? [])],
        knowsSkills: true,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota / private-mode errors
    }
  }

  load(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as SaveData;
      if (parsed.version !== SAVE_VERSION) return false;
      this.state = {
        ...createDefaultSave(),
        ...parsed,
        mode: 'overworld',
        activeBattle: null,
        pendingEvolution: null,
      };
      // Saves from before the crest rename keep their first crest.
      if (!parsed.knowsSkills) {
        // a save from before the skill trees: one free Fresh Start Potion to try things out
        this.state.knowsSkills = true;
        this.state.inventory = { ...this.state.inventory, 'fresh-start': (this.state.inventory['fresh-start'] ?? 0) + 1 };
      }
      this.state.badges = this.state.badges.map((b) => (b === 'Boulder Badge' ? 'Stone Crest' : b));
      this.notify();
      return true;
    } catch {
      return false;
    }
  }

  // A practice session lasts until reload. All writes, including pagehide, are disabled.
  startPractice(): void {
    this.practice = true;
    const party = ['emberkit','aquashell','sproutling','sparkmouse','pebblor','breezeling']
      .map(id => createCreatureInstance(id, 6));
    this.state = {
      ...createDefaultSave(), starterChosen:true, starterSpeciesId:'emberkit', party,
      playerPos:{x:0,z:5}, playerFacing:Math.PI, mode:'overworld',
      activeBattle:null, pendingEvolution:null,
    };
    this.notify();
  }

  resetNewGame(): void {
    this.state = {
      ...createDefaultSave(),
      mode: 'overworld',
      activeBattle: null,
      pendingEvolution: null,
    };
    this.save();
    this.notify();
  }
}

export const gameStore = new GameStore();
