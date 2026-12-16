export const LIMITS = {
  deckMax: 100, handMax: 20, zoneMax: 3, zoneSizeMax: 20,
  groupMax: 10, patternMax: 6, conditionMax: 10, trials: 100_000,
} as const
/** 条件の zoneId に使う特別な値。HAND は初手、DECK は配ったあとに残る山札 */
export const HAND = 'hand'
export const DECK = 'deck'
/** 条件の groupId に使う特別な値。どのグループにも入らない残りのカード */
export const OTHER = 'other'

export type Zone = { id: string; name: string; size: number }
export type Group = { id: string; name: string; count: number }
/** max が null のときは上限なし */
export type Condition = { id: string; groupId: string; zoneId: string; min: number; max: number | null }
/** conditions はすべて「かつ」。空なら必ず成立 */
export type Pattern = { id: string; name: string; conditions: Condition[] }
export type TableInput = { deckSize: number; handSize: number; zones: Zone[]; groups: Group[]; patterns: Pattern[] }
/** patterns[i] は TableInput.patterns[i] の成立確率（0〜1）。any は「どれか1つでも成立」 */
export type Probabilities = { patterns: number[]; any: number }
/** field：'deckSize' / 'handSize' / `zone:${id}` / 'zones' / `group:${id}` / 'groups' / `condition:${id}` */
export type InputError = { field: string; message: string }
