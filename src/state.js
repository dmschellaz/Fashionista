import { DEFAULT_OUTFIT } from './girl.js';
import { BACKPACK_SIZE, WAGON_SIZE } from './data.js';

const KEY = 'fashionista-save-v1';

export const state = {
  name: 'Bryce',
  sparkles: 20,
  bag: [],            // item ids
  wagon: false,
  outfit: JSON.parse(JSON.stringify(DEFAULT_OUTFIT)),
  made: [],           // pieces made so far {piece,item,pattern,ink,trim}
  shows: 0,
  best: 0,
  goals: { found: 0, sewn: 0, shows: 0, bought: 0 },
  started: false,
  music: 0,          // -1 off, 0..3 background track
};

export const capacity = () => (state.wagon ? WAGON_SIZE : BACKPACK_SIZE);

export function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s) Object.assign(state, s, { goals: { ...state.goals, ...(s.goals || {}) } });
  } catch { /* private mode etc. */ }
}

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
}

export function resetSave() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}
