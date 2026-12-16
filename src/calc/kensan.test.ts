// 検算表（docs/acceptance/kensan.md）を写したテスト。
// 期待値は依頼者が手計算で求めた値の写し。作り手は依頼者の許可なく変えない。
// 一致の基準は検算表の「書き方」のとおり、シミュレーション（100 万回、種を固定）の値が正解から標準誤差の 4 倍以内。
import { expect, test } from 'vitest'
import { simulate } from '@/calc/deal'
import { HAND } from '@/calc/model'
import type { Condition, Group, Pattern, TableInput } from '@/calc/model'

const TRIALS = 1_000_000
const group = (id: string, count: number): Group => ({ id, name: id, count })
const cond = (id: string, groupId: string, min: number, max: number | null): Condition => ({
  id,
  groupId,
  zoneId: HAND,
  min,
  max,
})
const atLeastOne = (id: string, groupId: string) => cond(id, groupId, 1, null)
/** 初手以外の領域への条件（6 番以降） */
const condIn = (id: string, groupId: string, zoneId: string, min: number, max: number | null): Condition => ({
  ...cond(id, groupId, min, max),
  zoneId,
})
/** 6〜9 番の共通の入力：デッキ 40、初手 5、シールド 5、A 4（残り 36 はその他） */
const withShield = (conditions: Condition[]): TableInput => ({
  deckSize: 40, handSize: 5, zones: [{ id: 'S', name: 'シールド', size: 5 }],
  groups: [group('A', 4)],
  patterns: [pattern('p1', conditions)],
})
const pattern = (id: string, conditions: Condition[]): Pattern => ({ id, name: id, conditions })

const cases: { no: number; input: TableInput; pattern: number | 'any'; expected: number }[] = [
  // 1. A 4枚を 1枚以上引く
  {
    no: 1,
    input: {
      deckSize: 40, handSize: 5, zones: [],
      groups: [group('A', 4)],
      patterns: [pattern('p1', [atLeastOne('c1', 'A')])],
    },
    pattern: 0,
    expected: 0.427071,
  },
  // 2. A 10枚を 1枚も引かない
  {
    no: 2,
    input: {
      deckSize: 40, handSize: 5, zones: [],
      groups: [group('A', 10)],
      patterns: [pattern('p1', [cond('c1', 'A', 0, 0)])],
    },
    pattern: 0,
    expected: 0.216572,
  },
  // 3. A 4枚・B 4枚をどちらも 1枚以上引く
  {
    no: 3,
    input: {
      deckSize: 40, handSize: 5, zones: [],
      groups: [group('A', 4), group('B', 4)],
      patterns: [pattern('p1', [atLeastOne('c1', 'A'), atLeastOne('c2', 'B')])],
    },
    pattern: 0,
    expected: 0.160180,
  },
  // 4. A・B・C 各 4枚をすべて 1枚以上引く
  {
    no: 4,
    input: {
      deckSize: 40, handSize: 5, zones: [],
      groups: [group('A', 4), group('B', 4), group('C', 4)],
      patterns: [pattern('p1', [atLeastOne('c1', 'A'), atLeastOne('c2', 'B'), atLeastOne('c3', 'C')])],
    },
    pattern: 0,
    expected: 0.049969,
  },
  // 5. 「A と B」または「A と C」のどれか1つでも成立する
  {
    no: 5,
    input: {
      deckSize: 40, handSize: 5, zones: [],
      groups: [group('A', 4), group('B', 4), group('C', 4)],
      patterns: [
        pattern('p1', [atLeastOne('c1', 'A'), atLeastOne('c2', 'B')]),
        pattern('p2', [atLeastOne('c3', 'A'), atLeastOne('c4', 'C')]),
      ],
    },
    pattern: 'any',
    expected: 0.270392,
  },
  // 6. A をシールドに 1枚以上
  { no: 6, input: withShield([condIn('c1', 'A', 'S', 1, null)]), pattern: 0, expected: 0.427071 },
  // 7. A 4枚すべてがシールドに入る（4枚以上・4枚以下）
  { no: 7, input: withShield([condIn('c1', 'A', 'S', 4, 4)]), pattern: 0, expected: 0.000055 },
  // 8. A を初手に 1枚以上、かつシールドに 1枚以上
  {
    no: 8,
    input: withShield([condIn('c1', 'A', HAND, 1, null), condIn('c2', 'A', 'S', 1, null)]),
    pattern: 0,
    expected: 0.154010,
  },
  // 9. A を初手に 1枚以上、かつシールドに 1枚も入らない（0枚以上・0枚以下）
  {
    no: 9,
    input: withShield([condIn('c1', 'A', HAND, 1, null), condIn('c2', 'A', 'S', 0, 0)]),
    pattern: 0,
    expected: 0.273061,
  },
]

// 正解から標準誤差の 4 倍以内か。正解が 0 や 1 だと幅が 0 になるので、以下で比べ、浮動小数点の誤差ぶん 1e-12 を足す。
const withinFourSigma = (actual: number, expected: number) =>
  Math.abs(actual - expected) <= 4 * Math.sqrt((expected * (1 - expected)) / TRIALS) + 1e-12

test('一致の判定：正解が 0 や 1 のとき、シミュレーションも同じ値なら一致とみなす', () => {
  expect(withinFourSigma(0, 0)).toBe(true)
  expect(withinFourSigma(1, 1)).toBe(true)
  expect(withinFourSigma(0.001, 0)).toBe(false)
})

test.each(cases)('検算表 $no', ({ no, input, pattern, expected }) => {
  const result = simulate(input, { trials: TRIALS, seed: no })
  const actual = pattern === 'any' ? result.any : result.patterns[pattern]
  expect(withinFourSigma(actual, expected)).toBe(true)
})
