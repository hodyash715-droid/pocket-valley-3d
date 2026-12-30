import type { ModelsAndVfxContract } from '../types/modules';
import { BattleVfxManager } from '../vfx';
import { createCharacterModel, type CharacterModelOptions } from './characters';
import { createCreatureModel, creatureDetailPending, creatureUpgradeReady, detailForFight, fightDetailReady, inDetail, warmCreatureDetail, whenCreatureDetail } from './creatures';
import { createFolkModel } from './folk';
import { createCaptureOrbModel, createGymBadgeModel } from './props';

export {
  createCreatureModel,
  createCharacterModel,
  createFolkModel,
  createCaptureOrbModel,
  createGymBadgeModel,
  BattleVfxManager,
};
export type { CharacterModelOptions };

export const modelsAndVfx: ModelsAndVfxContract = {
  createCreatureModel,
  warmCreatureDetail,
  creatureDetailPending,
  creatureUpgradeReady,
  whenCreatureDetail,
  inDetail,
  detailForFight,
  fightDetailReady,
  createCharacterModel,
  createFolkModel,
  createCaptureOrbModel,
  createGymBadgeModel,
  BattleVfxManager,
};
