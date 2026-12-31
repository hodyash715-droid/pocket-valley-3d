import { Vector3, type Camera } from 'three';
import { getSpecies, isRareFamily } from '../data/creatures';
import { TYPE_COLORS } from '../data/typesChart';
import { isForSelf } from './fieldRules';
import { createSkillChooser, skillIcon, styleSign, type SkillPick } from '../ui/skills';
import type { BattleContext, CreatureInstance, EffectKind, Inventory, MoveDefinition } from '../types/game';
import { moveArtName, showArt, signatureArtName } from '../ui/moveArt';
import { creaturePortrait, speakerPortrait } from '../assets/portraits';
import { createRareMark, el } from '../ui/helpers';
import { t } from '../i18n';
import { speak } from '../audio/speech';
import '../styles/field.css';
import { bindKeyButton } from '../input/touch';
import { REALISTIC } from '../rendering/quality';

export interface FieldTagView {
  id: string;
  label: string;
  level: number;
  role: 'you' | 'auto' | 'wild' | 'trainer';
  /** An opponent the player is not aiming at. A tap on it changes that. */
  other?: boolean;
  hp: number;
  maxHp: number;
  pos: Vector3;
  /** What is running on it right now, and how much of its time is left (0..1). */
  effects: { kind: EffectKind; bad: boolean; left: number; word: string }[];
}

interface View {
  ctx: BattleContext;
  party: CreatureInstance[];
  active: CreatureInstance[];
  selected: CreatureInstance;
  enemy: CreatureInstance;
  /** The opponents on the field that the player is not aiming at. */
  others: CreatureInstance[];
  /** So many partners may stand on the field. */
  mayField: number;
  moves: MoveDefinition[];
  remaining: number[];
  maxCooldowns: number[];
  queued: number | null;
  inventory: Inventory;
  itemsLocked: boolean;
  paused: boolean;
  locked: boolean;
  message: string;
  tags: FieldTagView[];
  camera: Camera;
  /** 0 = dodge ready, 1 = just used */
  dash?: number;
  /** A perfect dodge has charged the next hit */
  counter?: boolean;
  /** Signature meter of the controlled partner, 0..1, and the move it unleashes */
  burst?: number;
  burstName?: string;
  burstType?: string;
}

const title = (m: CreatureInstance) => m.nickname ?? getSpecies(m.speciesId).name;
const KEY_HINT = / \[[^\]]+\]/g;
function label(node: HTMLElement, english: string) {
  const value = t(english);
  // on a touch screen the keyboard hints ("[F]") only take up room
  const text = document.body.classList.contains('is-touch') ? value.replace(KEY_HINT, '') : value;
  if (node.textContent !== text) node.textContent = text;
}

export interface EvolutionCard {
  fromId: string;
  toId: string;
  fromName: string;
  toName: string;
  /** Small line above the name, e.g. "Evolution · stage 2 of 3". */
  kicker: string;
  color: string;
  stats: { label: string; before: number; after: number }[];
  signature: string;
  learned?: string;
  /** What comes after this form, if anything. */
  next?: string;
}

export function createCommandBar(root: HTMLElement, command: (key: string) => void) {
  const panel = el('section', 'field-hud hidden');
  panel.setAttribute('aria-label', t('Live field battle'));

  // Slim overhead health bars projected from the 3D scene
  const tagsLayer = el('div', 'field-tags-layer');
  const tagPool = new Map<string, { wrap: HTMLElement; name: HTMLElement; fill: HTMLElement; effects: HTMLElement; shown: string }>();

  function button(parent: HTMLElement, key: string, text: string, cls = '') {
    const b = el('button', cls, text);
    b.type = 'button';
    b.dataset.command = key;
    b.onclick = () => command(key);
    parent.append(b);
    return b;
  }

  // --- Top: opponent plate + pause ---
  const top = el('div', 'field-top');
  const enemy = el('div', 'field-enemy');
  const enemyOwner = el('small', 'field-enemy-owner');
  const enemyStyle = el('div', 'field-enemy-style');
  const enemyRow = el('div', 'field-enemy-row');
  const enemyName = el('strong');
  const enemyLevel = el('span', 'field-enemy-level');
  const enemyRare = createRareMark();
  const enemyWho = el('div', 'field-enemy-who');
  enemyWho.append(enemyName, enemyRare);
  enemyRow.append(enemyWho, enemyLevel);
  const hp = el('div', 'field-hp field-hp-big');
  const hpFill = el('i');
  hp.append(hpFill);
  const enemyFoot = el('div', 'field-enemy-foot');
  const enemyHpText = el('span');
  const enemyPips = el('span', 'field-pips');
  enemyFoot.append(enemyHpText, enemyPips);
  const enemyFace = el('div', 'field-face field-face-enemy');
  const enemyFaceImg = document.createElement('img');
  enemyFaceImg.alt = '';
  enemyFaceImg.draggable = false;
  enemyFace.append(enemyFaceImg);
  const enemyInfo = el('div', 'field-enemy-info');
  const enemyHead = el('div', 'field-enemy-head');
  enemyHead.append(enemyOwner, enemyStyle);
  enemyInfo.append(enemyHead, enemyRow, hp, enemyFoot);
  enemy.append(enemyFace, enemyInfo);

  const topControls = el('div', 'field-top-controls');
  const pause = button(topControls, 'pause', 'Pause [Esc]');
  // the other opponents on the field: a tap aims at them
  const others = el('div', 'field-others');
  const otherSlots = Array.from({ length: 2 }, () => {
    const b = el('button', 'field-other');
    b.type = 'button';
    b.onclick = () => command('target:' + b.dataset.uid);
    const face = el('span', 'field-face');
    const faceImg = document.createElement('img');
    faceImg.alt = '';
    faceImg.draggable = false;
    face.append(faceImg);
    const nameEl = el('strong');
    const bar = el('div', 'field-hp');
    const fill = el('i');
    bar.append(fill);
    const body = el('span', 'field-other-body');
    body.append(nameEl, bar);
    b.append(face, body);
    others.append(b);
    return { b, faceImg, name: nameEl, fill };
  });
  const enemySide = el('div', 'field-enemy-side');
  enemySide.append(enemy, others);
  top.append(enemySide, topControls);

  const message = el('div', 'field-message');

  // --- Bottom left: the team ---
  const team = el('div', 'field-team');
  const slots = Array.from({ length: 6 }, (_, i) => {
    const b = button(team, 'party:' + i, '');
    const key = el('kbd', '', String(i + 1));
    const face = el('span', 'field-face');
    const faceImg = document.createElement('img');
    faceImg.alt = '';
    faceImg.draggable = false;
    face.append(faceImg);
    const body = el('span', 'field-slot-body');
    const nameEl = el('strong');
    const status = el('small');
    const barEl = el('div', 'field-hp');
    const fill = el('i');
    barEl.append(fill);
    body.append(nameEl, barEl);
    b.append(face, key, body, status);
    return { b, status, name: nameEl, fill, faceImg };
  });

  // --- Bottom centre: dodge + four moves ---
  const dock = el('div', 'field-dock');
  const dodge = el('div', 'field-dodge');
  const dodgeFill = el('i');
  const dodgeKey = el('kbd', '', 'Space');
  const dodgeText = el('strong', '', 'Dodge');
  dodge.append(dodgeFill, dodgeKey, dodgeText);
  bindKeyButton(dodge, 'Space'); // tap or click to dodge, same as the key
  const moves = el('div', 'field-moves');
  const actions = Array.from({ length: 4 }, (_, i) => {
    const b = button(moves, 'move:' + i, '');
    const cdOverlay = el('span', 'field-cd-bar');
    const key = el('kbd', '', String(i + 1));
    const nameEl = el('strong');
    const info = el('small');
    const art = el('span', 'field-art');
    const img = el('span', 'move-art');
    art.append(img, cdOverlay);
    b.append(art, key, nameEl, info);
    return { b, img, cdOverlay, name: nameEl, info };
  });
  // Signature move: fills as the partner fights, then unleashes a finisher
  const burst = button(dock, 'burst', '', 'field-burst');
  const burstFill = el('i');
  const burstKey = el('kbd', '', '5');
  const burstName = el('strong');
  const burstInfo = el('small');
  const burstArt = el('span', 'field-art');
  const burstImg = el('span', 'move-art');
  burstArt.append(burstImg);
  burst.append(burstFill, burstArt, burstKey, burstName, burstInfo);
  const HINT = 'WASD move  ·  Space dodge  ·  1–4 attack  ·  5 signature  ·  Tab switch';
  const hint = el('div', 'field-hint', HINT);
  dock.append(dodge, moves, burst);

  // Full-screen layers for the dramatic beats
  const flashLayer = el('div', 'field-flash');
  const bars = el('div', 'field-bars');
  panel.append(flashLayer, bars);

  // --- Bottom right: tools ---
  const tools = el('div', 'field-tools');
  const send = button(tools, 'all', 'Send all [F]');
  const recall = button(tools, 'recall', 'Recall [R]');
  const items = (['capture-orb', 'super-orb', 'potion', 'super-potion'] as const).map((id, i) => ({
    id,
    b: button(tools, 'item:' + id, '', id.endsWith('orb') ? 'is-seed' : 'is-tonic'),
    name: ['Bond Seed [B]', 'Star Seed', 'Berry Tonic [H]', 'Grand Tonic'][i],
  }));
  const run = button(tools, 'run', 'Leave battle', 'is-run');

  panel.append(tagsLayer, top, message, team, dock, hint, tools);

  function setFace(img: HTMLImageElement, speciesId: string) {
    if (img.dataset.species === speciesId) return;
    img.dataset.species = speciesId;
    const url = creaturePortrait(speciesId);
    if (url) img.src = url;
    (img.parentElement as HTMLElement).hidden = !url;
  }

  function setBar(fill: HTMLElement, cur: number, max: number) {
    const ratio = max > 0 ? Math.max(0, Math.min(1, cur / max)) : 0;
    fill.style.width = 100 * ratio + '%';
    fill.style.background = ratio > 0.5 ? '#4fdc8c' : ratio > 0.22 ? '#ffc94a' : '#ff5d55';
  }

  const proj = new Vector3();

  function syncOverheadTags(tags: FieldTagView[], camera: Camera) {
    const seen = new Set<string>();
    for (const t of tags) {
      seen.add(t.id);
      let entry = tagPool.get(t.id);
      if (!entry) {
        const wrap = el('div', 'field-unit-tag');
        const nameEl = el('span', 'field-unit-name');
        const barWrap = el('div', 'field-hp');
        const fill = el('i');
        barWrap.append(fill);
        const effects = el('div', 'field-effects');
        wrap.append(effects, nameEl, barWrap);
        const id = t.id;
        wrap.onclick = () => command('target:' + id);
        tagsLayer.append(wrap);
        entry = { wrap, name: nameEl, fill, effects, shown: '' };
        tagPool.set(t.id, entry);
      }

      proj.copy(t.pos);
      proj.y += 1.9;
      proj.project(camera);

      if (proj.z > 1 || proj.z < -1) {
        entry.wrap.style.display = 'none';
        continue;
      }

      entry.wrap.style.display = 'block';
      if (REALISTIC) {
        // moved as a finished picture: a new `left` and `top` would lay out and paint the panels again on every frame
        const x = Math.round((proj.x * 0.5 + 0.5) * window.innerWidth);
        const y = Math.round((-proj.y * 0.5 + 0.5) * window.innerHeight);
        entry.wrap.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      } else {
        entry.wrap.style.left = `${(proj.x * 0.5 + 0.5) * 100}%`;
        entry.wrap.style.top = `${(-proj.y * 0.5 + 0.5) * 100}%`;
      }
      entry.wrap.dataset.role = t.role;
      entry.wrap.classList.toggle('is-other', !!t.other);
      label(entry.name, t.role === 'you' ? `▼ ${t.label}` : t.role === 'auto' ? t.label : `${t.label} · Lv ${t.level}`);
      setBar(entry.fill, t.hp, t.maxHp);
      syncEffects(entry, t.effects);
    }

    for (const [id, entry] of tagPool) {
      if (!seen.has(id)) {
        entry.wrap.remove();
        tagPool.delete(id);
      }
    }
  }

  /** Rebuilt only when something starts or ends; in between just the clock hands move, in twenty steps. */
  function syncEffects(entry: { effects: HTMLElement; shown: string }, effects: FieldTagView['effects']) {
    const shown = effects.map((e) => e.kind + (e.bad ? '-' : '+')).join();
    if (shown !== entry.shown) {
      entry.shown = shown;
      entry.effects.replaceChildren(
        ...effects.map((e) => {
          const chip = el('span');
          chip.style.setProperty('--chip', e.bad ? '#c77bff' : '#43e08a');
          chip.title = t(e.word);
          chip.append(skillIcon(e.kind));
          return chip;
        })
      );
    }
    effects.forEach((e, i) => {
      const left = String(Math.ceil(e.left * 20) * 5);
      const chip = entry.effects.children[i] as HTMLElement;
      if (chip.dataset.left !== left) {
        chip.dataset.left = left;
        chip.style.setProperty('--left', left);
      }
    });
  }

  function float(pos: Vector3, text: string, kind: string, camera: Camera) {
    pos.y += 1.7;
    pos.project(camera);
    if (pos.z > 1 || pos.z < -1) return;
    const n = el('div', 'field-damage', text);
    n.dataset.kind = kind;
    n.style.left = 50 + 50 * pos.x + (Math.random() - 0.5) * 3 + '%';
    n.style.top = 50 - 50 * pos.y + '%';
    panel.append(n);
    window.setTimeout(() => n.remove(), kind === 'burst' ? 1250 : 900);
  }

  return {
    render(v: View) {
      if (!panel.isConnected) root.append(panel);
      panel.classList.remove('hidden');
      const locked = v.paused || v.locked;
      // these two never change, except when the player changed the language since the last battle
      label(hint, HINT);
      label(dodgeKey, 'Space');

      label(pause, v.paused ? 'Resume [Esc]' : 'Pause [Esc]');
      if (v.enemy) {
        label(enemyOwner, v.ctx.kind === 'wild' ? 'Wild creature' : (v.ctx.trainerName ?? 'Opponent'));
        setFace(enemyFaceImg, v.enemy.speciesId);
        label(enemyName, title(v.enemy));
        enemyRare.hidden = !isRareFamily(v.enemy.speciesId);
        panel.classList.toggle('has-rare', v.ctx.kind === 'wild' && !enemyRare.hidden);
        label(enemyRare.lastElementChild as HTMLElement, 'Rare');
        label(enemyLevel, `Lv ${v.enemy.level}`);
        label(enemyHpText, `${v.enemy.currentHp} / ${v.enemy.maxHp}`);
        setBar(hpFill, v.enemy.currentHp, v.enemy.maxHp);
        const styled = v.ctx.style ?? '';
        if (enemyStyle.dataset.style !== styled) {
          enemyStyle.dataset.style = styled;
          enemyStyle.replaceChildren(...(v.ctx.style ? [styleSign(v.ctx.style)] : []));
        }
        panel.classList.toggle('has-others', (v.ctx.onField ?? 1) > 1);
        otherSlots.forEach(({ b, faceImg, name: nameEl, fill }, i) => {
          const m = v.others[i];
          b.hidden = !m;
          if (!m) return;
          b.dataset.uid = m.uid;
          b.disabled = locked;
          b.title = t('Aim at this one (T)');
          setFace(faceImg, m.speciesId);
          label(nameEl, title(m));
          setBar(fill, m.currentHp, m.maxHp);
        });
        const pipKey = v.ctx.enemyParty.map((m) => (m.currentHp > 0 ? '1' : '0')).join('');
        if (enemyPips.dataset.key !== pipKey) {
          enemyPips.dataset.key = pipKey;
          enemyPips.replaceChildren(
            ...(v.ctx.enemyParty.length > 1
              ? v.ctx.enemyParty.map((m) => el('i', m.currentHp > 0 ? 'on' : ''))
              : [])
          );
        }
      }
      // keyboard help means nothing on a touch screen: the buttons explain themselves there
      const touch = document.body.classList.contains('is-touch');
      label(message, !touch ? v.message : v.message.startsWith('WASD') ? '' : v.message.replace(' · Esc to resume', ''));

      slots.forEach(({ b, name: nameEl, status, fill, faceImg }, i) => {
        const m = v.party[i];
        b.hidden = !m;
        if (!m) return;
        setFace(faceImg, m.speciesId);
        const active = v.active.includes(m);
        const manual = m === v.selected && active;
        b.disabled = locked || !m.currentHp;
        b.classList.toggle('manual', manual);
        b.classList.toggle('auto', active && !manual);
        b.classList.toggle('fainted', !m.currentHp);
        b.setAttribute('aria-pressed', String(manual));
        b.title = t(
          active ? 'Take direct control (Tab cycles partners on the field)' : 'Send this partner into the battle (Shift + number)'
        );
        label(status, !m.currentHp ? 'OUT' : manual ? 'YOU' : active ? 'AUTO' : v.active.length >= v.mayField ? 'SWAP' : 'SEND');
        label(nameEl, title(m));
        setBar(fill, m.currentHp, m.maxHp);
      });

      const dash = Math.max(0, Math.min(1, v.dash ?? 0));
      dodge.classList.toggle('is-cooling', dash > 0);
      dodge.classList.toggle('is-charged', !!v.counter);
      dodgeFill.style.height = `${dash * 100}%`;
      label(dodgeText, v.counter ? 'Counter!' : 'Dodge');

      actions.forEach(({ b, img, cdOverlay, name: nameEl, info }, i) => {
        const move = v.moves[i];
        b.hidden = !move;
        if (!move) return;
        const time = v.remaining[i] ?? 0;
        const maxCd = Math.max(0.1, v.maxCooldowns[i] ?? 1);
        b.disabled = locked || time > 0;
        b.classList.toggle('is-queued', v.queued === i);
        b.style.setProperty('--element', TYPE_COLORS[move.type]);
        b.title = t(move.description);
        cdOverlay.style.height = time > 0 ? `${Math.min(100, (time / maxCd) * 100)}%` : '0%';
        showArt(img, moveArtName(move));
        label(nameEl, move.name);
        label(
          info,
          time > 0
            ? `${time.toFixed(1)}s`
            : v.queued === i
              ? 'charging in…'
              : move.power
                ? `${move.type} ${move.power}`
                : move.fx?.effects?.[0]?.kind === 'mend'
                  ? 'healing'
                  : isForSelf(move)
                    ? `${move.type} boost`
                    : 'weakens'
        );
      });

      const charge = Math.max(0, Math.min(1, v.burst ?? 0));
      const ready = charge >= 1;
      burst.disabled = locked || !ready;
      burst.classList.toggle('is-ready', ready);
      burst.style.setProperty('--element', (v.burstType && TYPE_COLORS[v.burstType as keyof typeof TYPE_COLORS]) || '#ffd84d');
      if (v.burstType) showArt(burstImg, signatureArtName(v.burstType as keyof typeof TYPE_COLORS));
      burstFill.style.height = `${charge * 100}%`;
      label(burstName, v.burstName ?? 'Signature');
      label(burstInfo, ready ? 'Ready!' : `${Math.round(charge * 100)}%`);

      label(send, 'Send all [F]');
      label(recall, 'Recall [R]');
      send.disabled = locked || v.active.length >= v.mayField || !v.party.some((m) => m.currentHp > 0 && !v.active.includes(m));
      send.hidden = v.party.length < 2;
      recall.disabled = locked || v.active.length < 2;
      recall.hidden = v.party.length < 2;

      items.forEach(({ id, b, name: itemName }) => {
        const orb = id.endsWith('orb');
        const count = v.inventory[id] ?? 0;
        b.hidden = (orb && !v.ctx.canCatch) || (!count && (id === 'super-orb' || id === 'super-potion'));
        const selHpFull = v.selected ? v.selected.currentHp >= v.selected.maxHp : true;
        b.disabled = locked || !count || v.itemsLocked || (!orb && selHpFull);
        label(b, `${itemName} ×${count}`);
      });

      run.hidden = !v.ctx.canRun;
      run.disabled = locked;

      syncOverheadTags(v.tags, v.camera);
    },

    damage(pos: Vector3, amount: number, strong: boolean, camera: Camera, signature = false) {
      float(pos, '−' + amount, signature ? 'burst' : strong ? 'strong' : 'hit', camera);
    },

    /** Brief full-screen colour flash on the heaviest hits. */
    flash(color: string, strength = 0.55) {
      flashLayer.style.setProperty('--flash', color);
      flashLayer.style.setProperty('--flash-strength', String(strength));
      flashLayer.classList.remove('on');
      void flashLayer.offsetWidth; // restart the animation
      flashLayer.classList.add('on');
    },

    /** Letterbox bars for cinematic moments. */
    cinema(on: boolean) {
      bars.classList.toggle('on', on);
      panel.classList.toggle('is-cinema', on);
    },

    /** Signature cut-in: a slanted banner with the creature's portrait and the move name. */
    cutIn(speciesId: string, who: string, move: string, color: string, foe: boolean) {
      const banner = el('div', 'field-cutin' + (foe ? ' is-foe' : ''));
      banner.style.setProperty('--element', color);
      const url = creaturePortrait(speciesId);
      if (url) {
        const img = document.createElement('img');
        img.src = url;
        img.alt = '';
        banner.append(img);
      }
      const text = el('div', 'field-cutin-text');
      text.append(el('small', '', who), el('strong', '', move));
      banner.append(text);
      panel.append(banner);
      window.setTimeout(() => banner.remove(), 1500);
    },

    /** The trainer calls something across the field: a bubble with their face, under the opponent's plate. */
    bark(trainerName: string, text: string) {
      panel.querySelectorAll('.field-bark').forEach((n) => n.remove());
      const bubble = el('div', 'field-bark');
      const url = speakerPortrait(trainerName);
      if (url) {
        const img = document.createElement('img');
        img.src = url;
        img.alt = '';
        bubble.append(img);
      }
      const words = el('div', 'field-bark-text');
      words.append(el('small', '', trainerName), el('span', '', text));
      bubble.append(words);
      panel.append(bubble);
      speak(trainerName, text);
      window.setTimeout(() => bubble.remove(), 3400);
    },

    /** Title card when an opponent steps in. */
    title(kicker: string, name: string, color: string) {
      panel.querySelectorAll('.field-title').forEach((n) => n.remove());
      const card = el('div', 'field-title');
      card.style.setProperty('--element', color);
      card.append(el('small', '', kicker), el('strong', '', name));
      panel.append(card);
      window.setTimeout(() => card.remove(), 1700);
    },

    /** Evolution: a line of text under the creature while it changes (null clears it). */
    evolveCaption(text: string | null, color = '#ffd84d') {
      panel.querySelectorAll('.field-evo-caption').forEach((n) => n.remove());
      panel.classList.toggle('is-evolving', !!text || !!panel.querySelector('.field-evo'));
      if (!text) return;
      const line = el('div', 'field-evo-caption', text);
      line.style.setProperty('--element', color);
      panel.append(line);
    },

    /** Evolution: the result card with both portraits, the stat gains and what the new form brings. */
    evolveCard(card: EvolutionCard) {
      panel.querySelectorAll('.field-evo, .field-evo-caption').forEach((n) => n.remove());
      panel.classList.add('is-evolving');
      const box = el('div', 'field-evo');
      box.style.setProperty('--element', card.color);
      const faces = el('div', 'field-evo-faces');
      const face = (speciesId: string, cls: string) => {
        const wrap = el('span', 'field-evo-face ' + cls);
        const url = creaturePortrait(speciesId);
        if (url) {
          const img = document.createElement('img');
          img.src = url;
          img.alt = '';
          img.draggable = false;
          wrap.append(img);
        }
        return wrap;
      };
      faces.append(face(card.fromId, 'is-old'), el('span', 'field-evo-arrow', '➜'), face(card.toId, 'is-new'));
      const text = el('div', 'field-evo-text');
      text.append(
        el('small', '', card.kicker),
        el('strong', '', card.toName),
        el('span', '', `${card.fromName} grew into a new form!`)
      );
      const stats = el('div', 'field-evo-stats');
      for (const row of card.stats) {
        const line = el('div', 'field-evo-stat');
        line.append(
          el('b', '', row.label),
          el('span', '', String(row.before)),
          el('i', '', '➜'),
          el('span', 'is-after', String(row.after)),
          el('em', '', '+' + Math.max(0, row.after - row.before))
        );
        stats.append(line);
      }
      const extra = el('div', 'field-evo-extra');
      extra.append(el('span', '', `Signature · ${card.signature}`));
      if (card.learned) extra.append(el('span', 'is-move', `New move · ${card.learned}`));
      if (card.next) extra.append(el('span', 'is-next', card.next));
      const ok = button(box, 'confirm', 'Continue', 'field-evo-ok');
      ok.append(el('kbd', '', 'Space'));
      const side = el('div', 'field-evo-side');
      side.append(stats, extra);
      box.append(faces, text, side, ok);
      panel.append(box);
    },

    /** After an evolution: the player picks what the new form learns. Answers with nothing for "later". */
    skillChoice(mon: CreatureInstance, done: (picks: SkillPick[]) => void) {
      const chooser = createSkillChooser(mon, (picks) => {
        window.removeEventListener('keydown', onKey, true);
        chooser.element.remove();
        done(picks);
      });
      const onKey = (e: KeyboardEvent) => {
        if (!chooser.key(e)) return;
        e.preventDefault();
        e.stopPropagation();
      };
      window.addEventListener('keydown', onKey, true);
      panel.append(chooser.element);
    },

    evolveClear() {
      panel.classList.remove('is-evolving');
      panel.querySelectorAll('.field-evo, .field-evo-caption').forEach((n) => n.remove());
    },

    popup(pos: Vector3, text: string, kind: 'dodge' | 'perfect' | 'buff' | 'debuff', camera: Camera) {
      float(pos, text, kind, camera);
    },

    hide() {
      panel.classList.add('hidden');
      bars.classList.remove('on');
      panel.classList.remove('is-cinema', 'is-evolving');
      flashLayer.classList.remove('on');
      panel.querySelectorAll('.field-cutin, .field-title, .field-evo, .field-evo-caption, .field-bark').forEach((n) => n.remove());
      for (const entry of tagPool.values()) {
        entry.wrap.remove();
      }
      tagPool.clear();
    },
  };
}
