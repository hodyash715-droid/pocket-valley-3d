import type { ItemDefinition, ItemId } from '../types/game';

export const ITEMS: Record<ItemId, ItemDefinition> = {
  'capture-orb': {
    id: 'capture-orb',
    name: 'Bond Seed',
    description: 'A glowing seed-pod that a wild creature can choose to bond with.',
    price: 150,
    kind: 'orb',
    catchMultiplier: 1.0,
    color: '#52d68a',
  },
  'super-orb': {
    id: 'super-orb',
    name: 'Star Seed',
    description: 'A gold-capped seed that shines brighter. Creatures bond with it much more easily.',
    price: 350,
    kind: 'orb',
    catchMultiplier: 1.85,
    color: '#4cc9f0',
  },
  potion: {
    id: 'potion',
    name: 'Berry Tonic',
    description: 'A sweet berry drink that restores 25 HP to one creature.',
    price: 100,
    kind: 'heal',
    healAmount: 25,
    color: '#8b5cf6',
  },
  'super-potion': {
    id: 'super-potion',
    name: 'Grand Tonic',
    description: 'A rich herbal tonic that restores 60 HP to one creature.',
    price: 250,
    kind: 'heal',
    healAmount: 60,
    color: '#ec4899',
  },
};

export const ITEM_LIST: ItemDefinition[] = [
  ITEMS['capture-orb'],
  ITEMS['super-orb'],
  ITEMS.potion,
  ITEMS['super-potion'],
];
