
import { Ability } from './types';

export const SKILLS = [
  { id: 'acrobacia', name: 'Acrobacia', ability: Ability.DEX },
  { id: 'adestrar_animais', name: 'Adestrar Animais', ability: Ability.WIS },
  { id: 'arcanismo', name: 'Arcanismo', ability: Ability.INT },
  { id: 'atletismo', name: 'Atletismo', ability: Ability.STR },
  { id: 'atuacao', name: 'Atuação', ability: Ability.CHA },
  { id: 'enganacao', name: 'Enganação', ability: Ability.CHA },
  { id: 'furtividade', name: 'Furtividade', ability: Ability.DEX },
  { id: 'historia', name: 'História', ability: Ability.INT },
  { id: 'intimidacao', name: 'Intimidação', ability: Ability.CHA },
  { id: 'intuicao', name: 'Intuição', ability: Ability.WIS },
  { id: 'investigacao', name: 'Investigação', ability: Ability.INT },
  { id: 'medicina', name: 'Medicina', ability: Ability.WIS },
  { id: 'natureza', name: 'Natureza', ability: Ability.INT },
  { id: 'percepcao', name: 'Percepção', ability: Ability.WIS },
  { id: 'persuasao', name: 'Persuasão', ability: Ability.CHA },
  { id: 'prestidigitacao', name: 'Prestidigitação', ability: Ability.DEX },
  { id: 'religiao', name: 'Religião', ability: Ability.INT },
  { id: 'sobrevivencia', name: 'Sobrevivência', ability: Ability.WIS },
];

export const calculateMod = (val: number) => Math.floor((val - 10) / 2);

export const getProficiencyBonus = (level: number) => {
  if (level <= 4) return 2;
  if (level <= 8) return 3;
  if (level <= 12) return 4;
  if (level <= 16) return 5;
  return 6;
};
