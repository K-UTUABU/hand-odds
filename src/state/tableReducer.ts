import { DECK, HAND, LIMITS, OTHER } from '@/calc/model'
import type { Condition, Group, Pattern, TableInput, Zone } from '@/calc/model'

export type TableAction =
  | { type: 'setDeckSize'; value: number }
  | { type: 'setHandSize'; value: number }
  | { type: 'addZone' }
  | { type: 'removeZone'; id: string }
  | { type: 'updateZone'; id: string; patch: Partial<Pick<Zone, 'name' | 'size'>> }
  | { type: 'addGroup' }
  | { type: 'removeGroup'; id: string }
  | { type: 'updateGroup'; id: string; patch: Partial<Pick<Group, 'name' | 'count'>> }
  | { type: 'addPattern' }
  | { type: 'removePattern'; id: string }
  | { type: 'renamePattern'; id: string; name: string }
  | { type: 'addCondition'; patternId: string }
  | { type: 'removeCondition'; patternId: string; conditionId: string }
  | { type: 'updateCondition'; patternId: string; conditionId: string; patch: Partial<Omit<Condition, 'id'>> }

const newZone = (): Zone => ({ id: crypto.randomUUID(), name: '', size: 5 })
const newGroup = (): Group => ({ id: crypto.randomUUID(), name: '', count: 0 })
const newPattern = (): Pattern => ({ id: crypto.randomUUID(), name: '', conditions: [] })

export const initialTable: TableInput = {
  deckSize: 40, handSize: 5, zones: [], groups: [newGroup()], patterns: [newPattern()],
}

/** 名前が空（空白だけも含む）なら「領域1」のような表示名を返す */
export function displayName(
  item: { name: string }, index: number, kind: 'グループ' | 'パターン' | '領域',
): string {
  return item.name.trim() === '' ? `${kind}${index + 1}` : item.name
}

/** 消した領域・グループを使う条件を、全パターンから取り除く */
const dropConditions = (patterns: Pattern[], key: 'groupId' | 'zoneId', id: string): Pattern[] =>
  patterns.map(p => ({ ...p, conditions: p.conditions.filter(c => c[key] !== id) }))

const editPattern = (state: TableInput, id: string, f: (p: Pattern) => Pattern): TableInput =>
  state.patterns.some(p => p.id === id)
    ? { ...state, patterns: state.patterns.map(p => (p.id === id ? f(p) : p)) } : state

/** 状態は検査前の入力をそのまま持つ。値の検査はしない（check の仕事） */
export function tableReducer(state: TableInput, action: TableAction): TableInput {
  switch (action.type) {
    case 'setDeckSize':
      return { ...state, deckSize: action.value }
    case 'setHandSize':
      return { ...state, handSize: action.value }
    case 'addZone':
      return state.zones.length >= LIMITS.zoneMax ? state : { ...state, zones: [...state.zones, newZone()] }
    case 'removeZone':
      if (!state.zones.some(z => z.id === action.id)) return state
      return {
        ...state,
        zones: state.zones.filter(z => z.id !== action.id),
        patterns: dropConditions(state.patterns, 'zoneId', action.id),
      }
    case 'updateZone':
      if (!state.zones.some(z => z.id === action.id)) return state
      return { ...state, zones: state.zones.map(z => (z.id === action.id ? { ...z, ...action.patch } : z)) }
    case 'addGroup':
      return state.groups.length >= LIMITS.groupMax ? state : { ...state, groups: [...state.groups, newGroup()] }
    case 'removeGroup':
      if (state.groups.length <= 1 || !state.groups.some(g => g.id === action.id)) return state
      return {
        ...state,
        groups: state.groups.filter(g => g.id !== action.id),
        patterns: dropConditions(state.patterns, 'groupId', action.id),
      }
    case 'updateGroup':
      if (!state.groups.some(g => g.id === action.id)) return state
      return { ...state, groups: state.groups.map(g => (g.id === action.id ? { ...g, ...action.patch } : g)) }
    case 'addPattern':
      return state.patterns.length >= LIMITS.patternMax
        ? state : { ...state, patterns: [...state.patterns, newPattern()] }
    case 'removePattern':
      if (state.patterns.length <= 1 || !state.patterns.some(p => p.id === action.id)) return state
      return { ...state, patterns: state.patterns.filter(p => p.id !== action.id) }
    case 'renamePattern':
      return editPattern(state, action.id, p => ({ ...p, name: action.name }))
    case 'addCondition': {
      const target = state.patterns.find(p => p.id === action.patternId)
      if (!target || target.conditions.length >= LIMITS.conditionMax) return state
      const c: Condition = { id: crypto.randomUUID(), groupId: state.groups[0].id, zoneId: HAND, min: 1, max: null }
      return editPattern(state, action.patternId, p => ({ ...p, conditions: [...p.conditions, c] }))
    }
    case 'removeCondition': {
      const target = state.patterns.find(p => p.id === action.patternId)
      if (!target?.conditions.some(c => c.id === action.conditionId)) return state
      return editPattern(state, action.patternId, p => ({
        ...p, conditions: p.conditions.filter(c => c.id !== action.conditionId),
      }))
    }
    case 'updateCondition': {
      const { groupId, zoneId } = action.patch
      const target = state.patterns.find(p => p.id === action.patternId)
      if (!target?.conditions.some(c => c.id === action.conditionId)) return state
      if (groupId !== undefined && groupId !== OTHER && !state.groups.some(g => g.id === groupId)) return state
      if (zoneId !== undefined && zoneId !== HAND && zoneId !== DECK && !state.zones.some(z => z.id === zoneId)) return state
      return editPattern(state, action.patternId, p => ({
        ...p, conditions: p.conditions.map(c => (c.id === action.conditionId ? { ...c, ...action.patch } : c)),
      }))
    }
  }
}
