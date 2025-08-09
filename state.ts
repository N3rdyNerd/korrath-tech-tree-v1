/**
 * Global application state. Tracks the current mode (group or personal),
 * available points, unlocked nodes, loaded tech tree, and IDs for the
 * current campaign and character. The state can be persisted across sessions
 * via localStorage.
 */
export const state = {
  mode: 'group' as 'group' | 'personal',
  points: { group: 0, personal: 0 },
  unlocked: { group: new Set<string>(), personal: new Set<string>() },
  maxTier: 1,
  branch: 'all',
  tech: [] as Array<{
    id: string;
    type: 'group' | 'personal';
    tier: number;
    name: string;
    cost: number;
    branch: string;
    desc: string;
    req: string[];
  }>,
  campaignId: '',
  characterId: ''
};

const LAST_KEY = 'korrath:last-ids';

/**
 * Load the last used campaign and character IDs from localStorage into state.
 */
export function loadLastIds() {
  try {
    const v = JSON.parse(localStorage.getItem(LAST_KEY) || '{}');
    state.campaignId = v.campaignId || '';
    state.characterId = v.characterId || '';
  } catch {
    // ignore
  }
}

/**
 * Persist the current campaign and character IDs to localStorage.
 */
export function saveLastIds() {
  localStorage.setItem(
    LAST_KEY,
    JSON.stringify({ campaignId: state.campaignId, characterId: state.characterId })
  );
}