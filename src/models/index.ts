import type { ModelsAndVfxContract } from '../types/modules';
import { BattleVfxManager } from '../vfx';
import { createCharacterModel, type CharacterModelOptions } from './characters';
import { createCreatureModel } from './creatures';
import { createCaptureOrbModel, createGymBadgeModel } from './props';

export {
  createCreatureModel,
  createCharacterModel,
  createCaptureOrbModel,
  createGymBadgeModel,
  BattleVfxManager,
};
export type { CharacterModelOptions };

export const modelsAndVfx: ModelsAndVfxContract = {
  createCreatureModel,
  createCharacterModel,
  createCaptureOrbModel,
  createGymBadgeModel,
  BattleVfxManager,
};
