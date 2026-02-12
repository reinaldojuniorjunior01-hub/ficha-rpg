
export enum Ability {
  STR = 'Força',
  DEX = 'Destreza',
  CON = 'Constituição',
  INT = 'Inteligência',
  WIS = 'Sabedoria',
  CHA = 'Carisma'
}

export interface Attack {
  id: string;
  name: string;
  type: 'corpo-a-corpo' | 'distância' | 'magia';
  baseAbility: Ability;
  proficient: boolean;
  damage: string; 
  damageType: string;
}

export interface Spell {
  id: string;
  name: string;
  level: number;
  school: string;
  castingTime: string;
  range: string;
  components: string;
  description: string;
}

export interface Equipment {
  id: string;
  name: string;
  weight: number;
  quantity: number;
  description?: string;
}

export interface Feature {
  id: string;
  name: string;
  description: string;
}

export interface MagicItem {
  id: string;
  name: string;
  description: string;
  attunement: boolean;
}

export interface Character {
  id: string;
  name: string;
  class: string;
  subclass: string;
  race: string;
  background: string;
  level: number;
  alignment: string;
  player: string;
  inspiration: number;
  
  abilities: Record<Ability, number>;
  
  currentHp: number;
  maxHp: number;
  tempHp: number;
  hitDiceMax: number;
  hitDiceCurrent: number;
  hitDiceType: string;
  
  deathSaveSuccesses: number;
  deathSaveFailures: number;
  
  ac: number;
  shieldBonus: number;
  isShieldEquipped: boolean;
  speed: number;
  
  proficiencies: string[]; 
  expertises: string[];
  savingThrowProficiencies: string[]; // New field for Saving Throws
  armorProficiencies: string[];
  weaponProficiencies: string[];
  toolProficiencies: string[];
  
  attacks: Attack[];
  spells: Spell[];
  spellSlots: Record<number, { max: number; current: number }>;
  
  classFeatures: Feature[];
  speciesFeatures: Feature[];
  feats: Feature[];
  
  magicItems: MagicItem[];
  inventory: Equipment[];
  coins: {
    cp: number;
    sp: number;
    ep: number;
    gp: number;
    pp: number;
  };
  notes: string;
}

export interface RollResult {
  id: string;
  formula: string;
  rolls: number[];
  total: number;
  timestamp: number;
  isCritical?: boolean;
  isFumble?: boolean;
  label?: string;
}
