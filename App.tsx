
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Character, Ability, RollResult, Attack, Spell, Equipment, Feature, MagicItem } from './types';
import { SKILLS, calculateMod, getProficiencyBonus } from './constants';
import {
  Plus, Trash2, Save, Upload, Download, Dices, Shield,
  Sword, Wand2, Backpack, BookOpen, Scroll, Heart, Wind, Zap, RefreshCw, X,
  Sparkles, Volume2, VolumeX, Medal, Fingerprint, Sparkle, Link, Flame,
  Clock, Target, Boxes, Info, Star, ChevronDown, ChevronUp, ShieldCheck,
  Skull, CheckCircle2, XCircle, Coins, HeartPulse, Minus, Settings, Type as TypeIcon,
  Palette, Users, Hammer, Axe, BookCheck, ShieldAlert, Brain, Eye, Speech, Dumbbell, Move,
  Landmark, Telescope, Music, Ghost, Wrench, Sword as WarriorIcon, TreeDeciduous, Moon,
  Crown, User, ShieldHalf, Activity
} from 'lucide-react';

const LOCAL_STORAGE_KEY = 'grim_dnd_characters_v4'; // Incremented version

// --- SISTEMA DE ÁUDIO ARCANO ---
class AudioGrimoire {
  ctx: AudioContext | null = null;
  muted: boolean = false;

  private init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setMuted(m: boolean) {
    this.muted = m;
  }

  playShake() {
    if (this.muted) return;
    this.init();
    const now = this.ctx!.currentTime;
    for (let i = 0; i < 4; i++) {
      this.noiseBurst(now + i * 0.15, 0.05, 0.1);
    }
  }

  playClack() {
    if (this.muted) return;
    this.init();
    this.noiseBurst(this.ctx!.currentTime, 0.02, 0.3, 8000);
  }

  playImpact(isCritical: boolean = false) {
    if (this.muted) return;
    this.init();
    const now = this.ctx!.currentTime;
    const osc = this.ctx!.createOscillator();
    const gain = this.ctx!.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isCritical ? 150 : 100, now);
    osc.frequency.exponentialRampToValueAtTime(0.01, now + 0.3);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    osc.connect(gain);
    gain.connect(this.ctx!.destination);
    osc.start();
    osc.stop(now + 0.3);
    this.noiseBurst(now, 0.1, 0.2, 2000);
    if (isCritical) {
      this.noiseBurst(now + 0.05, 0.2, 0.1, 5000);
    }
  }

  playSpellCast() {
    if (this.muted) return;
    this.init();
    const now = this.ctx!.currentTime;
    const osc = this.ctx!.createOscillator();
    const gain = this.ctx!.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.5);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
    osc.connect(gain);
    gain.connect(this.ctx!.destination);
    osc.start();
    osc.stop(now + 0.5);
  }

  private noiseBurst(time: number, duration: number, volume: number, filterFreq: number = 3000) {
    const bufferSize = this.ctx!.sampleRate * duration;
    const buffer = this.ctx!.createBuffer(1, bufferSize, this.ctx!.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = this.ctx!.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx!.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx!.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + duration);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx!.destination);
    noise.start(time);
  }
}

const audioSfx = new AudioGrimoire();

const createEmptyCharacter = (): Character => ({
  id: crypto.randomUUID(),
  name: 'Novo Herói',
  class: '',
  subclass: '',
  race: '',
  background: '',
  level: 1,
  alignment: '',
  player: '',
  inspiration: 0,
  abilities: {
    [Ability.STR]: 10,
    [Ability.DEX]: 10,
    [Ability.CON]: 10,
    [Ability.INT]: 10,
    [Ability.WIS]: 10,
    [Ability.CHA]: 10,
  },
  currentHp: 10,
  maxHp: 10,
  tempHp: 0,
  hitDiceMax: 1,
  hitDiceCurrent: 1,
  hitDiceType: 'd8',
  deathSaveSuccesses: 0,
  deathSaveFailures: 0,
  ac: 10,
  shieldBonus: 2,
  isShieldEquipped: false,
  speed: 9,
  proficiencies: [],
  expertises: [],
  savingThrowProficiencies: [], // Init empty
  armorProficiencies: [],
  weaponProficiencies: [],
  toolProficiencies: [],
  attacks: [],
  spells: [],
  spellSlots: {
    1: { max: 0, current: 0 },
    2: { max: 0, current: 0 },
    3: { max: 0, current: 0 },
    4: { max: 0, current: 0 },
    5: { max: 0, current: 0 },
    6: { max: 0, current: 0 },
    7: { max: 0, current: 0 },
    8: { max: 0, current: 0 },
    9: { max: 0, current: 0 },
  },
  classFeatures: [],
  speciesFeatures: [],
  feats: [],
  magicItems: [],
  inventory: [],
  coins: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
  notes: ''
});

type ThemeType = 'dark' | 'sepia' | 'blood' | 'greek' | 'cosmos' | 'warrior' | 'bard' | 'monk' | 'rogue' | 'artificer' | 'druid' | 'void';

const App: React.FC = () => {
  const [characters, setCharacters] = useState<Character[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [rollHistory, setRollHistory] = useState<RollResult[]>([]);
  const [isRollerOpen, setIsRollerOpen] = useState(false);
  const [isRolling, setIsRolling] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [customFormula, setCustomFormula] = useState('');

  // Settings State
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [fontSize, setFontSize] = useState(16);
  const [theme, setTheme] = useState<ThemeType>('dark');

  const historyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY) || localStorage.getItem('grim_dnd_characters_v3') || localStorage.getItem('grim_dnd_characters_v2');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Migration logic
          const migrated = parsed.map(c => ({
            ...c,
            expertises: c.expertises || [],
            savingThrowProficiencies: c.savingThrowProficiencies || []
          }));
          setCharacters(migrated);
          setActiveId(migrated[0].id);
        } else {
          // No characters found in storage, create default
          const newChar = createEmptyCharacter();
          setCharacters([newChar]);
          setActiveId(newChar.id);
        }
      } catch (e) {
        console.error("Erro ao carregar fichas", e);
        // Error parsing, create default
        const newChar = createEmptyCharacter();
        setCharacters([newChar]);
        setActiveId(newChar.id);
      }
    } else {
      // No saved data, create default
      const newChar = createEmptyCharacter();
      setCharacters([newChar]);
      setActiveId(newChar.id);
    }

    const savedFontSize = localStorage.getItem('grim_font_size');
    if (savedFontSize) setFontSize(parseInt(savedFontSize));
    const savedTheme = localStorage.getItem('grim_theme');
    if (savedTheme) setTheme(savedTheme as ThemeType);
  }, []);

  useEffect(() => {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(characters));
  }, [characters]);

  useEffect(() => {
    localStorage.setItem('grim_font_size', fontSize.toString());
  }, [fontSize]);

  useEffect(() => {
    localStorage.setItem('grim_theme', theme);
  }, [theme]);

  useEffect(() => {
    audioSfx.setMuted(isMuted);
  }, [isMuted]);

  useEffect(() => {
    if (historyRef.current) {
      historyRef.current.scrollTop = 0;
    }
  }, [rollHistory, isRolling]);

  const activeChar = useMemo(() =>
    characters.find(c => c.id === activeId) || null,
    [characters, activeId]);

  const updateActiveChar = (updates: Partial<Character>) => {
    if (!activeId) return;
    setCharacters(prev => prev.map(c => c.id === activeId ? { ...c, ...updates } : c));
  };

  const addCharacter = () => {
    const next = createEmptyCharacter();
    setCharacters(prev => [...prev, next]);
    setActiveId(next.id);
  };

  const deleteCharacter = (idToDelete: string | null) => {
    if (!idToDelete) return;
    const charToDelete = characters.find(c => c.id === idToDelete);
    const charName = charToDelete?.name || 'este personagem';
    if (!confirm(`Tem certeza que deseja apagar permanentemente ${charName}?`)) return;
    setCharacters(prev => {
      const nextList = prev.filter(c => c.id !== idToDelete);
      if (nextList.length === 0) {
        const newChar = createEmptyCharacter();
        setActiveId(newChar.id);
        return [newChar];
      }
      if (idToDelete === activeId) {
        setActiveId(nextList.length > 0 ? nextList[0].id : null);
      }
      return nextList;
    });
  };

  const handleRoll = useCallback((formula: string, label: string = 'Teste') => {
    const match = formula.toLowerCase().match(/(\d*)d(\d+)([+-]\d+)?/);
    if (!match) return null;
    setIsRolling(true);
    setIsRollerOpen(true);
    audioSfx.playShake();
    const clackInterval = setInterval(() => audioSfx.playClack(), 200);
    return new Promise<RollResult>((resolve) => {
      setTimeout(() => {
        clearInterval(clackInterval);
        const count = parseInt(match[1]) || 1;
        const sides = parseInt(match[2]);
        const modifier = parseInt(match[3]) || 0;
        const rolls: number[] = [];
        for (let i = 0; i < count; i++) {
          rolls.push(Math.floor(Math.random() * sides) + 1);
        }
        const total = rolls.reduce((a, b) => a + b, 0) + modifier;
        const isCritical = sides === 20 && rolls.includes(20);
        const isFumble = sides === 20 && rolls.includes(1);
        const newRoll: RollResult = {
          id: crypto.randomUUID(),
          formula,
          rolls,
          total,
          timestamp: Date.now(),
          isCritical,
          isFumble,
          label
        };
        audioSfx.playImpact(isCritical);
        setRollHistory(prev => [newRoll, ...prev.slice(0, 49)]);
        setIsRolling(false);
        resolve(newRoll);
      }, 800);
    });
  }, []);

  const handleDeathSaveRoll = async () => {
    if (!activeChar) return;
    const result = await handleRoll('1d20', 'Teste contra a Morte');
    if (!result) return;
    if (result.total >= 10) {
      if (result.total === 20) {
        alert("Milagre! Você recupera 1 PV e estabiliza.");
        updateActiveChar({ currentHp: 1, deathSaveSuccesses: 0, deathSaveFailures: 0 });
      } else {
        const next = Math.min(3, activeChar.deathSaveSuccesses + 1);
        updateActiveChar({ deathSaveSuccesses: next });
        if (next === 3) alert("Você está estável!");
      }
    } else {
      let failCount = 1;
      if (result.rolls[0] === 1) failCount = 2;
      const next = Math.min(3, activeChar.deathSaveFailures + failCount);
      updateActiveChar({ deathSaveFailures: next });
      if (next === 3) alert("O destino foi cruel. O herói sucumbiu...");
    }
  };

  const exportJSON = () => {
    if (!activeChar) return;
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(activeChar));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `${activeChar.name.replace(/\s+/g, '_')}_ficha.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const importJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const imported = JSON.parse(ev.target?.result as string);
        imported.id = crypto.randomUUID();
        if (!imported.coins) imported.coins = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
        if (!imported.armorProficiencies) imported.armorProficiencies = [];
        if (!imported.weaponProficiencies) imported.weaponProficiencies = [];
        if (!imported.toolProficiencies) imported.toolProficiencies = [];
        if (!imported.expertises) imported.expertises = [];
        if (!imported.savingThrowProficiencies) imported.savingThrowProficiencies = [];
        if (!imported.feats) imported.feats = [];
        if (imported.inspiration === undefined) imported.inspiration = 0;
        setCharacters(prev => [...prev, imported]);
        setActiveId(imported.id);
      } catch (err) {
        alert("Arquivo de ficha inválido.");
      }
    };
    reader.readAsText(file);
  };

  // Logic moved to initialization effect


  if (!activeChar) return null;

  const profBonus = getProficiencyBonus(activeChar.level);
  const totalAC = activeChar.ac + (activeChar.isShieldEquipped ? activeChar.shieldBonus : 0);

  const themeClasses: Record<ThemeType, string> = {
    dark: 'text-amber-100 parchment',
    sepia: 'text-stone-900 parchment',
    blood: 'text-red-100 parchment-blood',
    greek: 'text-stone-900 parchment-greek',
    cosmos: 'text-indigo-100 parchment-cosmos',
    warrior: 'text-slate-100 parchment-warrior',
    bard: 'text-pink-100 parchment-bard',
    monk: 'text-orange-950 parchment',
    rogue: 'text-stone-100 parchment',
    artificer: 'text-cyan-100 parchment',
    druid: 'text-emerald-50 parchment-druid',
    void: 'text-violet-100 parchment-void'
  };

  const renderProfBox = (list: string[], field: 'armorProficiencies' | 'weaponProficiencies' | 'toolProficiencies', icon: any, label: string) => (
    <div className="bg-stone-950/40 rounded-lg p-3 border border-amber-900/10 shadow-inner space-y-2">
      <div className="flex justify-between items-center border-b border-amber-900/10 pb-1">
        <span className="text-[10px] uppercase font-bold text-amber-700 flex items-center gap-1.5">{icon} {label}</span>
        <button onClick={() => updateActiveChar({ [field]: [...(list || []), ''] })} className="p-0.5 hover:text-amber-400 transition-colors"><Plus size={14} /></button>
      </div>
      <div className="grid grid-cols-1 gap-1.5">
        {(list || []).map((item, idx) => (
          <div key={idx} className="flex items-center gap-2 group">
            <input className="bg-stone-900/30 border-b border-stone-800 text-[10px] p-1 flex-1 outline-none placeholder:text-stone-800 focus:border-amber-700 transition-colors" placeholder="Definir..." value={item} onChange={e => {
              const next = [...list]; next[idx] = e.target.value; updateActiveChar({ [field]: next });
            }} />
            <button onClick={() => updateActiveChar({ [field]: list.filter((_, i) => i !== idx) })} className="opacity-0 group-hover:opacity-100 text-red-900 hover:text-red-600 transition-all"><Trash2 size={12} /></button>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div
      className={`min-h-screen p-4 md:p-8 flex flex-col gap-6 max-w-6xl mx-auto shadow-2xl ornate-border my-4 transition-all duration-300 ${themeClasses[theme]}`}
      style={{ fontSize: `${fontSize}px` }}
    >
      <header className="flex flex-col md:flex-row justify-between items-center gap-4 border-b-2 border-amber-900/40 pb-6 z-10 relative">
        <div className="flex items-center gap-4">
          <div className="bg-stone-900 p-3 rounded-full border border-amber-700 shadow-lg text-amber-500">
            <BookOpen size={28} />
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-bold tracking-widest text-amber-700 mb-1">Códice de Heróis</span>
            <div className="flex items-center gap-2">
              <select
                value={activeId || ''}
                onChange={(e) => setActiveId(e.target.value)}
                className="bg-stone-900/80 text-amber-100 border border-amber-800 p-2 font-medieval text-xl rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all"
              >
                {characters.map(c => (
                  <option key={c.id} value={c.id}>{c.name || 'Sem Nome'}</option>
                ))}
              </select>
              <button onClick={addCharacter} className="p-2.5 bg-stone-900 border border-amber-800 rounded-lg hover:bg-amber-900/40 transition-colors shadow-md text-amber-500" title="Novo Personagem">
                <Plus size={20} />
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex gap-2">
            <button onClick={exportJSON} className="flex items-center gap-2 bg-stone-900 border border-amber-800 px-4 py-2 rounded-lg hover:bg-amber-900/40 text-xs font-bold transition-all shadow-md">
              <Download size={14} className="text-amber-500" /> Exportar
            </button>
            <label className="flex items-center gap-2 bg-stone-900 border border-amber-800 px-4 py-2 rounded-lg hover:bg-amber-900/40 text-xs font-bold cursor-pointer transition-all shadow-md">
              <Upload size={14} className="text-amber-500" /> Importar
              <input type="file" className="hidden" onChange={importJSON} accept=".json" />
            </label>
          </div>
          <button onClick={() => setIsSettingsOpen(true)} className="p-2.5 bg-stone-900 border border-amber-800 rounded-lg hover:bg-amber-700/40 transition-colors shadow-md text-amber-500" title="Configurações">
            <Settings size={22} />
          </button>
        </div>
      </header>

      {/* SETTINGS OVERLAY */}
      {isSettingsOpen && (
        <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4">
          <div className="parchment ornate-border w-full max-w-2xl p-6 flex flex-col gap-6 shadow-2xl relative overflow-hidden">
            <button onClick={() => setIsSettingsOpen(false)} className="absolute top-4 right-4 text-amber-700 hover:text-amber-500 z-20">
              <X size={24} />
            </button>
            <h2 className="text-2xl font-medieval text-amber-600 border-b border-amber-900/50 pb-2 z-10">Configurações do Grimório</h2>

            <div className="flex flex-col gap-4 overflow-y-auto pr-2 scrollbar-thin z-10">
              <div className="flex flex-col gap-2">
                <label className="text-[10px] uppercase font-bold tracking-widest text-amber-700 flex items-center gap-2">
                  <TypeIcon size={14} /> Tamanho da Fonte
                </label>
                <div className="flex items-center gap-4 bg-stone-900/40 p-3 rounded border border-amber-900/20">
                  <button onClick={() => setFontSize(Math.max(12, fontSize - 1))} className="p-2 bg-stone-800 rounded hover:bg-stone-700">A-</button>
                  <span className="flex-1 text-center font-bold">{fontSize}px</span>
                  <button onClick={() => setFontSize(Math.min(24, fontSize + 1))} className="p-2 bg-stone-800 rounded hover:bg-stone-700">A+</button>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[10px] uppercase font-bold tracking-widest text-amber-700 flex items-center gap-2">
                  <Palette size={14} /> Temas de Poder
                </label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  <ThemeButton active={theme === 'dark'} onClick={() => setTheme('dark')} label="Sombrio" icon={<Medal size={14} />} />
                  <ThemeButton active={theme === 'sepia'} onClick={() => setTheme('sepia')} label="Pergaminho" icon={<Scroll size={14} />} />
                  <ThemeButton active={theme === 'blood'} onClick={() => setTheme('blood')} label="Sanguíneo" icon={<Flame size={14} />} />
                  <ThemeButton active={theme === 'greek'} onClick={() => setTheme('greek')} label="Grego" icon={<Landmark size={14} />} />
                  <ThemeButton active={theme === 'cosmos'} onClick={() => setTheme('cosmos')} label="Cosmos" icon={<Telescope size={14} />} />
                  <ThemeButton active={theme === 'warrior'} onClick={() => setTheme('warrior')} label="Guerreiro" icon={<WarriorIcon size={14} />} />
                  <ThemeButton active={theme === 'bard'} onClick={() => setTheme('bard')} label="Bardo" icon={<Music size={14} />} />
                  <ThemeButton active={theme === 'druid'} onClick={() => setTheme('druid')} label="Druida" icon={<TreeDeciduous size={14} />} />
                  <ThemeButton active={theme === 'void'} onClick={() => setTheme('void')} label="Vazio" icon={<Moon size={14} />} />
                  <ThemeButton active={theme === 'rogue'} onClick={() => setTheme('rogue')} label="Ladino" icon={<Ghost size={14} />} />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[10px] uppercase font-bold tracking-widest text-amber-700 flex items-center gap-2">
                  <Users size={14} /> Gerenciar Heróis
                </label>
                <div className="max-h-48 overflow-y-auto bg-stone-900/40 p-2 rounded border border-amber-900/20 flex flex-col gap-2 scrollbar-thin">
                  {characters.map(c => (
                    <div key={c.id} className="flex items-center justify-between bg-stone-800/50 p-2 rounded hover:bg-stone-800 transition-colors">
                      <span className="text-sm font-medieval truncate flex-1 pr-2">{c.name || 'Herói sem Nome'}</span>
                      <button onClick={() => deleteCharacter(c.id)} className="p-1 text-red-900 hover:text-red-500 transition-colors">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <button onClick={() => setIsSettingsOpen(false)} className="mt-4 bg-amber-700 hover:bg-amber-600 text-stone-900 font-bold py-2 rounded-lg transition-all z-20">
              Concluir
            </button>
          </div>
        </div>
      )}

      {/* CHARACTER HEADER INFO */}
      <section className="header-crest p-6 rounded-2xl shadow-xl border border-amber-900/20 z-10 flex flex-col md:flex-row gap-6">
        <div className="flex flex-col gap-2 md:w-1/3">
          <div className="flex flex-col group">
            <div className="flex items-center gap-2 text-amber-700 mb-1">
              <Crown size={14} />
              <label className="text-[10px] uppercase font-bold tracking-widest">Identidade do Herói</label>
            </div>
            <input
              value={activeChar.name}
              onChange={e => updateActiveChar({ name: e.target.value })}
              className="bg-transparent text-3xl font-medieval text-amber-500 outline-none border-b-2 border-transparent focus:border-amber-700 transition-all placeholder:text-stone-800"
              placeholder="Nome do Personagem"
            />
          </div>
          <div className="flex items-center gap-4 mt-2">
            <div className="bg-stone-950/60 px-4 py-2 rounded-lg border border-amber-900/30 flex flex-col items-center">
              <span className="text-[8px] uppercase font-black text-amber-700">Nível</span>
              <input
                type="number"
                value={activeChar.level}
                onChange={e => updateActiveChar({ level: parseInt(e.target.value) || 1 })}
                className="bg-transparent text-2xl font-medieval text-amber-400 w-10 text-center outline-none"
              />
            </div>
            <div className="bg-stone-950/60 px-4 py-2 rounded-lg border border-amber-900/30 flex flex-col items-center flex-1">
              <span className="text-[8px] uppercase font-black text-amber-700">Bônus Profic.</span>
              <span className="text-2xl font-medieval text-amber-400">+{profBonus}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 flex-1">
          <HeaderInfoField label="Classe" value={activeChar.class} icon={<Sword size={12} />} onChange={v => updateActiveChar({ class: v })} />
          <HeaderInfoField label="Subclasse" value={activeChar.subclass} icon={<Medal size={12} />} onChange={v => updateActiveChar({ subclass: v })} />
          <HeaderInfoField label="Raça" value={activeChar.race} icon={<User size={12} />} onChange={v => updateActiveChar({ race: v })} />
          <HeaderInfoField label="Antecedente" value={activeChar.background} icon={<Scroll size={12} />} onChange={v => updateActiveChar({ background: v })} />
          <HeaderInfoField label="Tendência" value={activeChar.alignment} icon={<Fingerprint size={12} />} onChange={v => updateActiveChar({ alignment: v })} />
          <div className="bg-stone-950/40 p-2 rounded-lg border border-amber-900/20 flex flex-col items-center justify-center">
            <span className="text-[8px] uppercase font-black text-amber-700 mb-1 flex items-center gap-1"><Sparkles size={10} /> Inspiração</span>
            <button
              onClick={() => updateActiveChar({ inspiration: activeChar.inspiration > 0 ? 0 : 1 })}
              className={`transition-all duration-300 ${activeChar.inspiration > 0 ? 'text-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.8)] scale-110' : 'text-stone-700 hover:text-stone-500'}`}
            >
              <Star size={24} fill={activeChar.inspiration > 0 ? "currentColor" : "none"} />
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 z-10">
        {/* ATTRIBUTES AND SAVING THROWS */}
        <div className="lg:col-span-3 flex flex-col gap-6">
          <div className="flex flex-col gap-6">
            <h2 className="text-xl font-medieval border-b border-amber-700/50 pb-2 flex items-center gap-2">Atributos</h2>
            <div className="grid grid-cols-2 lg:grid-cols-1 gap-y-12 gap-x-4">
              {(Object.values(Ability) as Ability[]).map(ability => (
                <AbilityBlock
                  key={ability}
                  ability={ability}
                  value={activeChar.abilities[ability]}
                  onRoll={handleRoll}
                  onChange={(v: number) => updateActiveChar({ abilities: { ...activeChar.abilities, [ability]: v } })}
                />
              ))}
            </div>
          </div>

          <div className="mt-8 p-4 bg-stone-900/60 rounded-xl border border-amber-900/30 shadow-lg">
            <h2 className="text-sm font-medieval text-amber-500 border-b border-amber-900/20 pb-2 mb-4 flex items-center gap-2">
              <ShieldCheck size={16} /> Salvaguardas (Resistências)
            </h2>
            <div className="space-y-3">
              {(Object.values(Ability) as Ability[]).map(ability => {
                const isProficient = activeChar.savingThrowProficiencies.includes(ability);
                const mod = calculateMod(activeChar.abilities[ability]);
                const total = mod + (isProficient ? profBonus : 0);
                return (
                  <div key={ability} className="flex items-center justify-between group">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => updateActiveChar({
                          savingThrowProficiencies: isProficient
                            ? activeChar.savingThrowProficiencies.filter(a => a !== ability)
                            : [...activeChar.savingThrowProficiencies, ability]
                        })}
                        className={`w-4 h-4 rounded-sm border flex items-center justify-center transition-all ${isProficient ? 'bg-amber-700 border-amber-500 text-stone-950' : 'bg-stone-950 border-stone-800 text-transparent'}`}
                      >
                        <CheckCircle2 size={10} strokeWidth={4} />
                      </button>
                      <span className="text-xs font-bold font-spectral text-amber-100/70">{ability}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-sm font-medieval font-bold ${total >= 0 ? 'text-amber-400' : 'text-stone-500'}`}>{total >= 0 ? '+' : ''}{total}</span>
                      <button
                        onClick={() => handleRoll(`1d20${total >= 0 ? '+' : ''}${total}`, `Salvaguarda: ${ability}`)}
                        className="p-1 hover:text-amber-400 opacity-0 group-hover:opacity-100 transition-all"
                      >
                        <Dices size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* COMBAT & VITALS */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="grid grid-cols-3 gap-4">
            <div className="relative bg-stone-900 rounded-xl border-2 border-amber-900/40 p-2 flex flex-col items-center shadow-xl group hover:border-amber-600 transition-all h-32">
              <Shield className={`absolute inset-0 m-auto ${activeChar.isShieldEquipped ? 'text-amber-500/10' : 'text-amber-900/10'} transition-colors w-24 h-24 pointer-events-none`} />
              <div className="z-10 flex flex-col items-center w-full">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-medieval uppercase font-bold text-amber-700 tracking-tighter">CA</span>
                  <button
                    onClick={() => updateActiveChar({ isShieldEquipped: !activeChar.isShieldEquipped })}
                    className={`transition-all p-0.5 rounded-md ${activeChar.isShieldEquipped ? 'text-amber-400 bg-amber-900/40' : 'text-stone-700 hover:text-amber-900'}`}
                  >
                    <ShieldCheck size={14} fill={activeChar.isShieldEquipped ? "currentColor" : "none"} />
                  </button>
                </div>
                <div className={`text-4xl font-medieval transition-all duration-300 ${activeChar.isShieldEquipped ? 'text-amber-400 scale-110 dice-glow' : 'text-amber-100'}`}>{totalAC}</div>
              </div>
              <div className="mt-auto w-full z-10 flex gap-2 border-t border-amber-900/20 pt-1.5">
                <div className="flex-1 flex flex-col items-center border-r border-amber-900/10"><span className="text-[7px] text-amber-900 uppercase font-black">Base</span><input type="number" className="bg-transparent text-center text-xs font-bold w-full outline-none" value={activeChar.ac} onChange={e => updateActiveChar({ ac: parseInt(e.target.value) || 0 })} /></div>
                <div className="flex-1 flex flex-col items-center"><span className="text-[7px] text-amber-900 uppercase font-black">Escudo</span><input type="number" className="bg-transparent text-center text-xs font-bold w-full outline-none" value={activeChar.shieldBonus} onChange={e => updateActiveChar({ shieldBonus: parseInt(e.target.value) || 0 })} /></div>
              </div>
            </div>
            <div className="relative bg-stone-900 rounded-xl border-2 border-amber-900/40 p-4 flex flex-col items-center cursor-pointer hover:bg-stone-800 hover:border-amber-600 transition-all shadow-xl h-32" onClick={() => handleRoll(`1d20+${calculateMod(activeChar.abilities[Ability.DEX])}`, 'Iniciativa')}>
              <Zap className="absolute top-1 right-1 text-amber-700/10" size={24} />
              <span className="text-[10px] font-medieval uppercase font-bold text-amber-700 tracking-tighter mb-2">Iniciativa</span>
              <span className="text-4xl font-medieval">{calculateMod(activeChar.abilities[Ability.DEX]) >= 0 ? '+' : ''}{calculateMod(activeChar.abilities[Ability.DEX])}</span>
            </div>
            <div className="relative bg-stone-900 rounded-xl border-2 border-amber-900/40 p-4 flex flex-col items-center shadow-xl h-32">
              <Wind className="absolute top-1 right-1 text-amber-700/10" size={24} />
              <span className="text-[10px] font-medieval uppercase font-bold text-amber-700 tracking-tighter mb-1">Desloc.</span>
              <input type="number" className="bg-transparent text-center text-4xl font-medieval w-full outline-none" value={activeChar.speed} onChange={e => updateActiveChar({ speed: parseInt(e.target.value) || 0 })} />
            </div>
          </div>

          <div className="bg-stone-800 p-6 rounded ornate-border shadow-2xl flex flex-col gap-4">
            <div className="flex justify-between items-start">
              <span className="flex items-center gap-2 font-medieval text-xl text-red-400"><Heart size={20} fill="currentColor" /> Vida</span>
              <div className="flex flex-col items-end gap-1">
                <div className="flex items-center gap-2"><span className="text-[10px] uppercase text-stone-500">Atual / Max</span><input type="number" className="w-12 bg-stone-900 border border-stone-700 text-center rounded p-1 font-bold text-sm" value={activeChar.currentHp} onChange={e => updateActiveChar({ currentHp: parseInt(e.target.value) || 0 })} /><span className="text-amber-700">/</span><input type="number" className="w-12 bg-stone-900 border border-stone-700 text-center rounded p-1 font-bold text-sm" value={activeChar.maxHp} onChange={e => updateActiveChar({ maxHp: parseInt(e.target.value) || 0 })} /></div>
                <div className="flex items-center gap-2"><span className="text-[10px] uppercase text-amber-600">Temporário</span><input type="number" className="w-12 bg-stone-950 border border-amber-900/30 text-center rounded p-1 font-bold text-sm" value={activeChar.tempHp} onChange={e => updateActiveChar({ tempHp: parseInt(e.target.value) || 0 })} /></div>
              </div>
            </div>
            <div className="h-4 w-full bg-stone-950 rounded-full overflow-hidden border border-stone-700 relative">
              <div className="h-full bg-gradient-to-r from-red-900 via-red-600 to-red-400 transition-all duration-700 absolute left-0 top-0" style={{ width: `${Math.min(100, (activeChar.currentHp / activeChar.maxHp) * 100)}%` }} />
            </div>
            <div className="grid grid-cols-2 gap-4 border-t border-amber-900/20 pt-4">
              <div className="flex flex-col gap-2">
                <span className="text-[10px] uppercase text-amber-700 tracking-widest">Dados de Vida</span>
                <div className="flex items-center gap-2">
                  <input type="number" className="w-10 bg-stone-900 border border-stone-700 text-center rounded text-xs p-1" value={activeChar.hitDiceCurrent} onChange={e => updateActiveChar({ hitDiceCurrent: parseInt(e.target.value) || 0 })} /><span className="text-stone-700">/</span><input type="number" className="w-10 bg-stone-900 border border-stone-700 text-center rounded text-xs p-1" value={activeChar.hitDiceMax} onChange={e => updateActiveChar({ hitDiceMax: parseInt(e.target.value) || 0 })} /><input type="text" className="w-10 bg-stone-950 border border-amber-900/20 text-center rounded text-[10px] font-black uppercase text-amber-500" value={activeChar.hitDiceType} onChange={e => updateActiveChar({ hitDiceType: e.target.value })} />
                </div>
              </div>
              <div className="flex flex-col gap-2 p-2 bg-stone-950/30 rounded-lg border border-red-900/10">
                <div className="flex justify-between items-center mb-1"><span className="text-[9px] uppercase text-red-700 font-bold">Morte</span><button onClick={handleDeathSaveRoll} className="text-red-900 hover:text-red-400 transition-colors"><Dices size={14} /></button></div>
                <div className="flex gap-2 justify-between">
                  <div className="flex gap-1">{[0, 1, 2].map(i => <HeartPulse key={i} size={16} className={i < activeChar.deathSaveSuccesses ? 'text-emerald-500' : 'text-stone-800'} fill={i < activeChar.deathSaveSuccesses ? 'currentColor' : 'none'} onClick={() => updateActiveChar({ deathSaveSuccesses: i + 1 === activeChar.deathSaveSuccesses ? i : i + 1 })} />)}</div>
                  <div className="flex gap-1">{[0, 1, 2].map(i => <Skull key={i} size={16} className={i < activeChar.deathSaveFailures ? 'text-red-600' : 'text-stone-800'} fill={i < activeChar.deathSaveFailures ? 'currentColor' : 'none'} onClick={() => updateActiveChar({ deathSaveFailures: i + 1 === activeChar.deathSaveFailures ? i : i + 1 })} />)}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-stone-900/60 p-4 rounded-lg border border-amber-900/20 shadow-xl flex flex-col gap-4">
            <div>
              <h2 className="text-lg font-medieval border-b border-amber-700/30 mb-4 flex items-center gap-2 text-amber-500"><Scroll size={18} /> Perícias</h2>
              <div className="grid grid-cols-1 gap-2 overflow-y-auto max-h-[300px] pr-2 scrollbar-thin">
                {SKILLS.map(skill => {
                  const isProficient = activeChar.proficiencies.includes(skill.id);
                  const isExpert = activeChar.expertises.includes(skill.id);
                  const mod = calculateMod(activeChar.abilities[skill.ability]);
                  const finalProfBonus = isExpert ? profBonus * 2 : (isProficient ? profBonus : 0);
                  const total = mod + finalProfBonus;
                  return (
                    <div key={skill.id} className="flex items-center justify-between group hover:bg-stone-800/50 p-1.5 rounded transition-colors border-b border-stone-800/50">
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => updateActiveChar({ proficiencies: isProficient ? activeChar.proficiencies.filter(id => id !== skill.id) : [...activeChar.proficiencies, skill.id] })}
                            className={`w-5 h-5 rounded flex items-center justify-center border transition-all ${isProficient ? 'bg-amber-700 border-amber-500 text-stone-950' : 'bg-stone-900 border-stone-700 text-transparent'}`}
                            title="Proficiência"
                          >
                            <CheckCircle2 size={12} strokeWidth={3} />
                          </button>
                          <button
                            onClick={() => updateActiveChar({ expertises: isExpert ? activeChar.expertises.filter(id => id !== skill.id) : [...activeChar.expertises, skill.id] })}
                            className={`w-5 h-5 rounded flex items-center justify-center border transition-all ${isExpert ? 'bg-amber-500 border-amber-400 text-stone-950 shadow-[0_0_8px_rgba(245,158,11,0.4)]' : 'bg-stone-900 border-stone-700 text-transparent'}`}
                            title="Especialização (Dobra Bônus)"
                          >
                            <ShieldHalf size={12} strokeWidth={3} />
                          </button>
                        </div>
                        <span className="text-sm font-spectral ml-1">{skill.name} <span className="text-[9px] text-amber-900 font-black uppercase">({skill.ability.substring(0, 3)})</span></span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`text-sm font-bold font-medieval ${total >= 0 ? 'text-amber-400' : 'text-stone-600'}`}>{total >= 0 ? '+' : ''}{total}</span>
                        <button onClick={() => handleRoll(`1d20${total >= 0 ? '+' : ''}${total}`, skill.name)} className="opacity-0 group-hover:opacity-100 p-1 hover:text-amber-400 transition-all"><Dices size={16} /></button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-amber-900/20 pt-4 space-y-3">
              <h3 className="text-sm font-medieval text-amber-600 uppercase tracking-widest flex items-center gap-2"><Medal size={14} /> Treinamentos</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {renderProfBox(activeChar.armorProficiencies, 'armorProficiencies', <Shield size={12} />, "Armaduras")}
                {renderProfBox(activeChar.weaponProficiencies, 'weaponProficiencies', <Axe size={12} />, "Armas")}
              </div>
              <div className="grid grid-cols-1">
                {renderProfBox(activeChar.toolProficiencies, 'toolProficiencies', <Hammer size={12} />, "Ferramentas")}
              </div>
            </div>
          </div>
        </div>

        {/* SECTION TABS */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          <SectionTabs activeChar={activeChar} updateActiveChar={updateActiveChar} handleRoll={handleRoll} profBonus={profBonus} />
        </div>
      </div>

      <div className={`fixed bottom-6 right-6 z-50 transition-all duration-300 transform ${isRollerOpen ? 'translate-y-0 opacity-100' : 'translate-y-12 opacity-0 pointer-events-none'}`}>
        <div className="bg-stone-900 border-2 border-amber-700 rounded-lg shadow-2xl w-80 flex flex-col overflow-hidden">
          <div className="bg-amber-900 p-3 flex justify-between items-center text-amber-100">
            <span className="font-medieval flex items-center gap-2"><Dices size={18} /> Mesa do Destino</span>
            <div className="flex items-center gap-2">
              <button onClick={() => setIsMuted(!isMuted)} className="p-1 hover:text-white transition-colors">{isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
              <button onClick={() => setIsRollerOpen(false)} className="hover:text-white"><X size={20} /></button>
            </div>
          </div>
          <div className="h-40 bg-stone-950 flex flex-col items-center justify-center relative border-b border-amber-900/50">
            {isRolling ? (
              <div className="flex flex-col items-center animate-pulse"><Dices size={64} className="text-amber-500 animate-spin" /><span className="text-amber-600 font-medieval text-xs mt-2 uppercase">Consultando os Deuses...</span></div>
            ) : rollHistory.length > 0 ? (
              <div className={`flex flex-col items-center p-4 transition-all duration-500 ${rollHistory[0].isCritical ? 'scale-110' : 'scale-100'}`}>
                <span className="text-[10px] uppercase font-bold text-amber-700 mb-1">{rollHistory[0].label}</span>
                <div className={`text-6xl font-medieval ${rollHistory[0].isCritical ? 'text-yellow-400 dice-glow' : rollHistory[0].isFumble ? 'text-red-600' : 'text-amber-100'}`}>{rollHistory[0].total}</div>
                <div className="text-[10px] text-stone-500 mt-2 font-mono">{rollHistory[0].formula} ({rollHistory[0].rolls.join(' + ')})</div>
              </div>
            ) : (
              <div className="text-stone-700 italic text-sm text-center px-4">Role um atributo ou use os botões abaixo</div>
            )}
          </div>
          <div className="p-4 border-t border-amber-900/50 flex flex-col gap-3 bg-stone-900">
            <div className="grid grid-cols-4 gap-2">
              {[4, 6, 8, 10, 12, 20, 100].map(d => <button key={d} disabled={isRolling} onClick={() => handleRoll(`1d${d}`, `d${d} Manual`)} className="bg-stone-800 hover:bg-amber-900 border border-amber-800 rounded py-1 text-sm font-medieval transition-colors">d{d}</button>)}
              <button onClick={() => setRollHistory([])} className="bg-stone-800 hover:bg-red-900 border border-stone-700 rounded py-1 flex items-center justify-center"><RefreshCw size={14} /></button>
            </div>
            <div className="flex gap-2">
              <input type="text" placeholder="2d6+4" className="flex-1 bg-stone-950 border border-amber-900 p-2 rounded text-sm outline-none text-amber-100" value={customFormula} onChange={e => setCustomFormula(e.target.value)} onKeyDown={e => e.key === 'Enter' && (handleRoll(customFormula, 'Personalizado'), setCustomFormula(''))} />
              <button onClick={() => { handleRoll(customFormula, 'Personalizado'); setCustomFormula(''); }} className="bg-amber-700 hover:bg-amber-600 text-stone-900 p-2 rounded"><Sword size={18} /></button>
            </div>
          </div>
        </div>
      </div>
      <button onClick={() => setIsRollerOpen(!isRollerOpen)} className={`fixed bottom-6 right-6 bg-amber-600 hover:bg-amber-500 text-stone-900 p-4 rounded-full shadow-lg transition-all z-40 ${isRollerOpen ? 'scale-0' : 'scale-100'}`}><Dices size={32} /></button>
    </div>
  );
};

const HeaderInfoField = ({ label, value, icon, onChange, type = 'text' }: { label: string, value: any, icon: React.ReactNode, onChange: (v: string) => void, type?: string }) => (
  <div className="flex flex-col gap-1 bg-stone-950/20 p-2 rounded-lg border border-amber-900/10 hover:border-amber-900/40 transition-all group">
    <label className="text-[7px] uppercase font-black tracking-widest text-amber-900 group-hover:text-amber-700 flex items-center gap-1">
      {icon} {label}
    </label>
    <input
      type={type}
      value={value}
      onChange={e => onChange(e.target.value)}
      className="bg-transparent border-b border-transparent focus:border-amber-900/50 outline-none p-0.5 text-xs font-bold text-amber-100 placeholder:text-stone-800"
      placeholder="..."
    />
  </div>
);

const ThemeButton = ({ active, onClick, label, icon }: { active: boolean, onClick: () => void, label: string, icon: React.ReactNode }) => (
  <button
    onClick={onClick}
    className={`p-2 border rounded transition-all flex flex-col items-center gap-1 text-[10px] font-bold ${active ? 'bg-amber-900 border-amber-400 text-white' : 'bg-stone-900 border-amber-900/30 text-amber-700 hover:bg-stone-800'}`}
  >
    {icon}
    {label}
  </button>
);

const AbilityBlock = ({ ability, value, onChange, onRoll }: any) => {
  const mod = calculateMod(value);
  const getIcon = () => {
    switch (ability) {
      case Ability.STR: return <Dumbbell size={18} />;
      case Ability.DEX: return <Move size={18} />;
      case Ability.CON: return <Shield size={18} />;
      case Ability.INT: return <Brain size={18} />;
      case Ability.WIS: return <Eye size={18} />;
      case Ability.CHA: return <Speech size={18} />;
      default: return null;
    }
  };
  return (
    <div className="relative flex flex-col items-center group">
      <div className="absolute inset-0 rounded-full border border-amber-900/10 scale-125 pointer-events-none group-hover:scale-150 transition-all duration-1000 opacity-30"></div>
      <div
        onClick={() => onRoll(`1d20${mod >= 0 ? '+' : ''}${mod}`, ability)}
        className="aspect-square w-32 bg-gradient-to-br from-stone-800 to-stone-950 rounded-full border-2 border-amber-700/50 cursor-pointer transition-all group-hover:bg-stone-800 group-hover:-translate-y-2 group-hover:border-amber-400 flex flex-col items-center justify-center relative overflow-hidden shadow-[0_10px_25px_rgba(0,0,0,0.6)]"
      >
        <div className="absolute inset-2 border border-amber-900/10 rounded-full pointer-events-none"></div>
        <div className="text-amber-900/20 absolute -top-1 right-2 scale-125 rotate-12 group-hover:text-amber-500/20 transition-colors">
          {getIcon()}
        </div>
        <span className="text-[11px] font-medieval uppercase font-bold text-amber-600 tracking-widest mb-1 z-10 drop-shadow-md">
          {ability}
        </span>
        <div className={`text-5xl font-medieval z-10 transition-colors drop-shadow-lg ${mod >= 0 ? 'text-amber-100' : 'text-stone-500'}`}>
          {mod >= 0 ? '+' : ''}{mod}
        </div>
        <div className="absolute inset-0 bg-amber-500/0 group-hover:bg-amber-500/5 transition-colors"></div>
      </div>
      <div className="absolute -bottom-5 flex items-center justify-center z-20">
        <div className="bg-stone-950 border-2 border-amber-600 w-12 h-12 rounded-full flex flex-col items-center justify-center shadow-[0_5px_15px_rgba(0,0,0,0.8)] group-hover:scale-110 group-hover:border-amber-400 transition-all duration-500 bg-[url('https://www.transparenttextures.com/patterns/dark-leather.png')]">
          <input
            type="number"
            value={value}
            onChange={e => onChange(parseInt(e.target.value) || 0)}
            onClick={e => e.stopPropagation()}
            className="bg-transparent w-full text-center text-sm font-bold text-amber-400 outline-none hover:text-white transition-colors"
          />
          <span className="text-[7px] text-amber-900 uppercase font-black -mt-1 select-none">VAL</span>
        </div>
      </div>
    </div>
  );
};

const SectionTabs = ({ activeChar, updateActiveChar, handleRoll, profBonus }: { activeChar: Character, updateActiveChar: (u: any) => void, handleRoll: any, profBonus: number }) => {
  const [tab, setTab] = useState<'ataques' | 'inventario' | 'magias' | 'classe' | 'especie' | 'talentos'>('ataques');
  const [invSubTab, setInvSubTab] = useState<'mochila' | 'magicos'>('mochila');
  const [spellLevelTab, setSpellLevelTab] = useState<number>(0);
  const [expanded, setExpanded] = useState<string | null>(null);

  const addSpell = () => {
    const newSpell: Spell = {
      id: crypto.randomUUID(),
      name: 'Nova Magia',
      level: spellLevelTab,
      school: '',
      castingTime: '',
      range: '',
      components: '',
      description: ''
    };
    updateActiveChar({ spells: [...activeChar.spells, newSpell] });
  };

  const renderFeatureSection = (features: Feature[], field: 'classFeatures' | 'speciesFeatures' | 'feats', icon: any, label: string) => (
    <div className="space-y-3 mt-4">
      <div className="flex justify-between items-center border-b border-amber-900/20 pb-1.5">
        <h3 className="text-sm font-medieval text-amber-500 flex items-center gap-2">{icon} {label}</h3>
        <button onClick={() => updateActiveChar({ [field]: [...(features || []), { id: crypto.randomUUID(), name: `Nova Característica`, description: '' }] })} className="p-1 bg-stone-800 rounded-full hover:bg-amber-900 transition-colors"><Plus size={16} /></button>
      </div>
      <div className="space-y-2 max-h-80 overflow-y-auto pr-2 scrollbar-thin">
        {(features || []).map(f => (
          <div key={f.id} className="bg-stone-900/80 rounded border border-amber-900/10 overflow-hidden shadow-md group">
            <div className="p-2.5 flex items-center justify-between cursor-pointer hover:bg-stone-800/40 transition-colors" onClick={() => setExpanded(expanded === f.id ? null : f.id)}>
              <input className="bg-transparent font-medieval text-sm text-amber-200 outline-none w-full border-b border-transparent focus:border-amber-700 transition-colors" value={f.name} onClick={e => e.stopPropagation()} onChange={e => updateActiveChar({ [field]: features.map(x => x.id === f.id ? { ...x, name: e.target.value } : x) })} />
              <div className="flex items-center gap-2 ml-2">
                <button onClick={e => { e.stopPropagation(); updateActiveChar({ [field]: features.filter(x => x.id !== f.id) }); }} className="text-stone-800 hover:text-red-700 opacity-0 group-hover:opacity-100 transition-all"><Trash2 size={12} /></button>
                <ChevronDown size={14} className={`text-amber-700 transition-transform ${expanded === f.id ? 'rotate-180' : ''}`} />
              </div>
            </div>
            {expanded === f.id && (
              <div className="p-3 pt-0 border-t border-amber-900/5 bg-stone-950/20">
                <textarea className="w-full bg-transparent p-1.5 text-xs h-24 outline-none resize-none italic leading-relaxed" placeholder="Descreva os efeitos..." value={f.description} onChange={e => updateActiveChar({ [field]: features.map(x => x.id === f.id ? { ...x, description: e.target.value } : x) })} />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <nav className="flex flex-wrap bg-stone-900 rounded-lg overflow-hidden border border-amber-900/30 shadow-lg">
        <TabBtn active={tab === 'ataques'} onClick={() => setTab('ataques')} icon={<Sword size={14} />} label="Atk" />
        <TabBtn active={tab === 'magias'} onClick={() => setTab('magias')} icon={<Wand2 size={14} />} label="Mag" />
        <TabBtn active={tab === 'classe'} onClick={() => setTab('classe')} icon={<Medal size={14} />} label="Classe" />
        <TabBtn active={tab === 'especie'} onClick={() => setTab('especie')} icon={<Fingerprint size={14} />} label="Espécie" />
        <TabBtn active={tab === 'talentos'} onClick={() => setTab('talentos')} icon={<Zap size={14} />} label="Talentos" />
        <TabBtn active={tab === 'inventario'} onClick={() => setTab('inventario')} icon={<Backpack size={14} />} label="Inv" />
      </nav>
      <div className="min-h-[400px]">
        {tab === 'ataques' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center"><h3 className="font-medieval text-lg text-amber-500">Ataques</h3><button onClick={() => updateActiveChar({ attacks: [...activeChar.attacks, { id: crypto.randomUUID(), name: 'Novo Ataque', type: 'corpo-a-corpo', baseAbility: Ability.STR, proficient: true, damage: '1d8', damageType: 'Cortante' }] })} className="p-1 hover:text-amber-400 bg-stone-800 rounded-full transition-all"><Plus size={20} /></button></div>
            {activeChar.attacks.map(attack => {
              const attackMod = calculateMod(activeChar.abilities[attack.baseAbility]);
              const totalAtk = attackMod + (attack.proficient ? profBonus : 0);
              return (
                <div key={attack.id} className="bg-stone-800/80 p-3 rounded ornate-border space-y-2 shadow-xl group">
                  <div className="flex justify-between">
                    <input className="bg-transparent font-medieval outline-none w-2/3 border-b border-transparent focus:border-amber-700" value={attack.name} onChange={e => updateActiveChar({ attacks: activeChar.attacks.map(a => a.id === attack.id ? { ...a, name: e.target.value } : a) })} />
                    <button onClick={() => updateActiveChar({ attacks: activeChar.attacks.filter(a => a.id !== attack.id) })} className="text-stone-600 hover:text-red-500 transition-colors"><Trash2 size={14} /></button>
                  </div>
                  <div className="flex gap-2 text-[10px] items-center">
                    <select className="bg-stone-900 border border-stone-700 rounded p-1 text-amber-100" value={attack.baseAbility} onChange={e => updateActiveChar({ attacks: activeChar.attacks.map(a => a.id === attack.id ? { ...a, baseAbility: e.target.value as Ability } : a) })}>{Object.values(Ability).map(ab => <option key={ab} value={ab}>{ab}</option>)}</select>
                    <label className="flex items-center gap-1 font-bold text-amber-900"><input type="checkbox" checked={attack.proficient} onChange={e => updateActiveChar({ attacks: activeChar.attacks.map(a => a.id === attack.id ? { ...a, proficient: e.target.checked } : a) })} /> Prof.</label>
                    <input className="bg-stone-900 border border-stone-700 p-1 w-12 rounded text-center" value={attack.damage} onChange={e => updateActiveChar({ attacks: activeChar.attacks.map(a => a.id === attack.id ? { ...a, damage: e.target.value } : a) })} />
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handleRoll(`1d20${totalAtk >= 0 ? '+' : ''}${totalAtk}`, `Atq: ${attack.name}`)} className="flex-1 bg-amber-900 hover:bg-amber-800 text-xs py-1.5 rounded font-bold">Ataque ({totalAtk >= 0 ? '+' : ''}{totalAtk})</button>
                    <button onClick={() => handleRoll(`${attack.damage}${attackMod >= 0 ? '+' : ''}${attackMod}`, `Dano: ${attack.name}`)} className="flex-1 bg-stone-900 hover:bg-stone-700 py-1.5 rounded text-xs">Dano ({attack.damage})</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {tab === 'magias' && (
          <div className="space-y-4">
            <header className="flex justify-between items-center border-b border-amber-900/30 pb-2">
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
                {([0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const).map(lvl => (
                  <button key={lvl} onClick={() => setSpellLevelTab(lvl)} className={`px-3 py-1 rounded text-[10px] font-black border transition-all ${spellLevelTab === lvl ? 'bg-amber-700 text-stone-950 border-amber-500' : 'bg-stone-900 text-amber-900 border-amber-900/30'}`}>{lvl === 0 ? 'T' : lvl}</button>
                ))}
              </div>
              <button onClick={addSpell} className="p-1 hover:text-amber-400 bg-stone-800 rounded-full shrink-0"><Plus size={20} /></button>
            </header>
            <div className="space-y-4 max-h-[450px] overflow-y-auto pr-2 scrollbar-thin">
              {activeChar.spells.filter(s => s.level === spellLevelTab).map(spell => (
                <div key={spell.id} className="bg-stone-900/80 rounded-xl border border-amber-900/40 shadow-xl overflow-hidden group hover:border-amber-600/50 transition-all">
                  <div className="p-3 cursor-pointer flex items-center justify-between hover:bg-stone-800/40 transition-colors" onClick={() => setExpanded(expanded === spell.id ? null : spell.id)}>
                    <div className="flex items-center gap-2 flex-1">
                      <ChevronDown size={14} className={`text-amber-700 transition-transform ${expanded === spell.id ? 'rotate-180' : ''}`} />
                      <input className="bg-transparent font-medieval text-lg block outline-none w-full border-b border-transparent focus:border-amber-700 transition-colors" value={spell.name} onClick={e => e.stopPropagation()} onChange={e => updateActiveChar({ spells: activeChar.spells.map(s => s.id === spell.id ? { ...s, name: e.target.value } : s) })} />
                    </div>
                    <button onClick={e => { e.stopPropagation(); updateActiveChar({ spells: activeChar.spells.filter(s => s.id !== spell.id) }); }} className="text-stone-600 hover:text-red-500 ml-2 transition-colors"><Trash2 size={14} /></button>
                  </div>
                  {expanded === spell.id && (
                    <div className="p-4 pt-0 space-y-3 bg-stone-950/20 border-t border-amber-900/10">
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 pt-3">
                        <SpellMeta label="Escola" value={spell.school} icon={<Sparkle size={12} />} onChange={v => updateActiveChar({ spells: activeChar.spells.map(s => s.id === spell.id ? { ...s, school: v } : s) })} />
                        <SpellMeta label="Tempo" value={spell.castingTime} icon={<Clock size={12} />} onChange={v => updateActiveChar({ spells: activeChar.spells.map(s => s.id === spell.id ? { ...s, castingTime: v } : s) })} />
                        <SpellMeta label="Alcance" value={spell.range} icon={<Target size={12} />} onChange={v => updateActiveChar({ spells: activeChar.spells.map(s => s.id === spell.id ? { ...s, range: v } : s) })} />
                        <SpellMeta label="Comp." value={spell.components} icon={<Boxes size={12} />} className="col-span-2 md:col-span-3" onChange={v => updateActiveChar({ spells: activeChar.spells.map(s => s.id === spell.id ? { ...s, components: v } : s) })} />
                      </div>
                      <textarea className="w-full bg-stone-950/70 p-3 text-sm rounded-lg border border-stone-800 focus:border-amber-800 outline-none h-32 resize-none italic font-spectral leading-relaxed" value={spell.description} placeholder="Efeito da magia..." onChange={e => updateActiveChar({ spells: activeChar.spells.map(s => s.id === spell.id ? { ...s, description: e.target.value } : s) })} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
        {tab === 'classe' && renderFeatureSection(activeChar.classFeatures, 'classFeatures', <BookCheck size={18} />, "Características de Classe")}
        {tab === 'especie' && renderFeatureSection(activeChar.speciesFeatures, 'speciesFeatures', <Fingerprint size={18} />, "Características de Espécie")}
        {tab === 'talentos' && renderFeatureSection(activeChar.feats, 'feats', <Zap size={18} />, "Talentos e Feitos")}
        {tab === 'inventario' && (
          <div className="space-y-4 flex flex-col h-full">
            <div className="bg-stone-950/50 p-3 rounded-xl border border-amber-900/20 shadow-inner grid grid-cols-5 gap-2">
              <CoinBox label="PC" color="text-orange-700" value={activeChar.coins.cp} onChange={v => updateActiveChar({ coins: { ...activeChar.coins, cp: parseInt(v) || 0 } })} />
              <CoinBox label="PP" color="text-stone-400" value={activeChar.coins.sp} onChange={v => updateActiveChar({ coins: { ...activeChar.coins, sp: parseInt(v) || 0 } })} />
              <CoinBox label="PE" color="text-emerald-400" value={activeChar.coins.ep} onChange={v => updateActiveChar({ coins: { ...activeChar.coins, ep: parseInt(v) || 0 } })} />
              <CoinBox label="PO" color="text-yellow-500" value={activeChar.coins.gp} onChange={v => updateActiveChar({ coins: { ...activeChar.coins, gp: parseInt(v) || 0 } })} />
              <CoinBox label="PL" color="text-blue-300" value={activeChar.coins.pp} onChange={v => updateActiveChar({ coins: { ...activeChar.coins, pp: parseInt(v) || 0 } })} />
            </div>
            <nav className="flex gap-2 border-b border-amber-900/20 pb-2">
              <button onClick={() => setInvSubTab('mochila')} className={`text-[10px] uppercase font-bold px-3 py-1 rounded transition-all ${invSubTab === 'mochila' ? 'bg-amber-800 text-stone-100' : 'text-amber-900 hover:text-amber-600'}`}>Mochila</button>
              <button onClick={() => setInvSubTab('magicos')} className={`text-[10px] uppercase font-bold px-3 py-1 rounded transition-all flex items-center gap-1.5 ${invSubTab === 'magicos' ? 'bg-amber-800 text-stone-100' : 'text-amber-900 hover:text-amber-600'}`}><Sparkles size={10} /> Itens Mágicos ({activeChar.magicItems?.length || 0}/3)</button>
            </nav>
            {invSubTab === 'mochila' ? (
              <div className="space-y-4 animate-in fade-in duration-300">
                <div className="flex justify-between items-center"><h3 className="font-medieval text-lg text-amber-500">Mochila</h3><button onClick={() => updateActiveChar({ inventory: [...activeChar.inventory, { id: crypto.randomUUID(), name: 'Item', weight: 1, quantity: 1, description: '' }] })} className="p-1 hover:text-amber-400 bg-stone-800 rounded-full transition-all"><Plus size={20} /></button></div>
                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2 scrollbar-thin">
                  {activeChar.inventory.map(item => (
                    <div key={item.id} className="bg-stone-900/50 rounded-lg border border-amber-900/10 transition-all overflow-hidden group">
                      <div className="p-2 flex gap-2 items-center cursor-pointer hover:bg-stone-800/40" onClick={() => setExpanded(expanded === item.id ? null : item.id)}>
                        <ChevronDown size={14} className={`text-amber-700 transition-transform ${expanded === item.id ? 'rotate-180' : ''}`} />
                        <input className="flex-1 bg-transparent text-sm font-spectral outline-none border-b border-transparent focus:border-amber-700" value={item.name} onClick={e => e.stopPropagation()} onChange={e => updateActiveChar({ inventory: activeChar.inventory.map(i => i.id === item.id ? { ...i, name: e.target.value } : i) })} />
                        <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                          <span className="text-[8px] text-stone-500 uppercase font-black">Qtd:</span>
                          <input type="number" className="w-10 bg-stone-800 rounded p-1 text-xs outline-none text-center" value={item.quantity} onChange={e => updateActiveChar({ inventory: activeChar.inventory.map(i => i.id === item.id ? { ...i, quantity: parseInt(e.target.value) || 0 } : i) })} />
                        </div>
                        <button onClick={e => { e.stopPropagation(); updateActiveChar({ inventory: activeChar.inventory.filter(i => i.id !== item.id) }) }} className="text-stone-700 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"><Trash2 size={14} /></button>
                      </div>
                      {expanded === item.id && (
                        <div className="px-3 pb-3 pt-1 border-t border-amber-900/5">
                          <textarea className="w-full bg-stone-950/40 p-2 text-xs rounded outline-none h-16 resize-none italic font-spectral" placeholder="Notas sobre o item..." value={item.description || ''} onChange={e => updateActiveChar({ inventory: activeChar.inventory.map(i => i.id === item.id ? { ...i, description: e.target.value } : i) })} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-4 animate-in fade-in duration-300">
                <div className="flex justify-between items-center"><h3 className="font-medieval text-lg text-amber-500">Slots de Sintonização</h3>{(!activeChar.magicItems || activeChar.magicItems.length < 3) && (<button onClick={() => updateActiveChar({ magicItems: [...(activeChar.magicItems || []), { id: crypto.randomUUID(), name: 'Novo Item Mágico', description: '', attunement: false }] })} className="p-1 hover:text-amber-400 bg-stone-800 rounded-full transition-all"><Plus size={20} /></button>)}</div>
                <div className="space-y-3">
                  {(!activeChar.magicItems || activeChar.magicItems.length === 0) ? (<div className="text-center p-8 bg-stone-900/40 rounded-xl border border-dashed border-amber-900/20 text-stone-600 italic text-sm">Nenhum item mágico registrado.</div>) : (activeChar.magicItems.map(item => (
                    <div key={item.id} className={`bg-stone-900/80 rounded-xl border-2 transition-all overflow-hidden ${item.attunement ? 'border-amber-600 shadow-[0_0_10px_rgba(180,83,9,0.2)]' : 'border-amber-900/20'}`}>
                      <div className="p-3 flex items-center justify-between gap-3">
                        <button onClick={() => updateActiveChar({ magicItems: activeChar.magicItems.map(mi => mi.id === item.id ? { ...mi, attunement: !mi.attunement } : mi) })} className={`p-1.5 rounded-lg border transition-all ${item.attunement ? 'bg-amber-900/40 border-amber-500 text-amber-400' : 'bg-stone-950 border-stone-800 text-stone-700 hover:text-amber-900'}`} title={item.attunement ? "Sintonizado" : "Não Sintonizado"}><Link size={14} /></button>
                        <input className="flex-1 bg-transparent font-medieval text-sm outline-none border-b border-transparent focus:border-amber-700" value={item.name} onChange={e => updateActiveChar({ magicItems: activeChar.magicItems.map(mi => mi.id === item.id ? { ...mi, name: e.target.value } : mi) })} />
                        <button onClick={() => updateActiveChar({ magicItems: activeChar.magicItems.filter(mi => mi.id !== item.id) })} className="text-stone-800 hover:text-red-700 transition-colors"><Trash2 size={14} /></button>
                      </div>
                      <textarea className="w-full bg-stone-950/20 p-2 text-[10px] h-16 outline-none resize-none italic font-spectral border-t border-amber-900/5" placeholder="Efeito do item..." value={item.description} onChange={e => updateActiveChar({ magicItems: activeChar.magicItems.map(mi => mi.id === item.id ? { ...mi, description: e.target.value } : mi) })} />
                    </div>
                  )))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const SpellMeta = ({ label, value, icon, onChange, className = "" }: any) => (
  <div className={`flex flex-col gap-1 ${className}`}>
    <span className="text-[8px] uppercase font-black text-amber-900 flex items-center gap-1">{icon} {label}</span>
    <input value={value} onChange={e => onChange(e.target.value)} className="bg-stone-900/40 border border-stone-800 text-[10px] p-1.5 rounded outline-none focus:border-amber-900/50 transition-colors" />
  </div>
);

const CoinBox = ({ label, color, value, onChange }: any) => (
  <div className="flex flex-col items-center bg-stone-900 rounded-lg p-1.5 border border-amber-900/10">
    <span className={`text-[8px] font-black uppercase mb-1 ${color}`}>{label}</span>
    <input type="number" value={value} onChange={e => onChange(e.target.value)} className="bg-transparent w-full text-center text-xs font-bold outline-none" />
  </div>
);

const TabBtn = ({ active, onClick, icon, label }: any) => (
  <button onClick={onClick} className={`flex-1 min-w-[50px] flex items-center justify-center gap-2 p-3 text-[10px] uppercase font-black tracking-widest transition-all ${active ? 'bg-amber-900 text-stone-100 shadow-[inset_0_-4px_0_#b45309]' : 'hover:bg-stone-800 text-amber-800'}`}>
    {icon} <span className="hidden lg:inline">{label}</span>
  </button>
);

export default App;
