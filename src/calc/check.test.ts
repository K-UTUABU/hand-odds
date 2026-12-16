import { expect, test } from 'vitest'
import { DECK, HAND, OTHER, type Condition, type TableInput } from '@/calc/model'
import { check } from '@/calc/check'

const cond = (o: Partial<Condition> = {}): Condition => ({ id: 'c1', groupId: 'A', zoneId: HAND, min: 1, max: null, ...o })
const base: TableInput = {
  deckSize: 40, handSize: 5, zones: [],
  groups: [{ id: 'A', name: 'A', count: 4 }],
  patterns: [{ id: 'p1', name: 'p', conditions: [cond()] }],
}
const withCond = (o: Partial<Condition>): TableInput => ({
  ...base, patterns: [{ id: 'p1', name: 'p', conditions: [cond(o)] }],
})
const withZones = (deckSize: number, handSize: number, ...sizes: number[]): TableInput => ({
  ...base, deckSize, handSize, zones: sizes.map((size, i) => ({ id: `z${i}`, name: `z${i}`, size })),
})
const fields = (i: TableInput) => check(i).map((e) => e.field)

test('正しい入力は誤りなし', () => expect(check(base)).toEqual([]))

test('デッキ枚数', () => {
  expect(check({ ...base, deckSize: 0 })).toEqual([{ field: 'deckSize', message: 'デッキ枚数は 1〜100 の整数で入力してください' }])
  expect(fields({ ...base, deckSize: 101 })).toEqual(['deckSize'])
  expect(fields({ ...base, deckSize: 100 })).toEqual([])
})

test('初手の枚数（20 は通り 21 は誤り）', () => {
  expect(fields({ ...base, handSize: 20 })).toEqual([])
  expect(check({ ...base, handSize: 21 })).toEqual([{ field: 'handSize', message: '初手の枚数は 1〜20 の整数で入力してください' }])
  expect(fields({ ...base, handSize: 0 })).toEqual(['handSize'])
})

test('領域の枚数（0 枚は誤り）', () => {
  expect(check(withZones(40, 5, 0))).toEqual([{ field: 'zone:z0', message: '枚数は 1〜20 の整数で入力してください' }])
  expect(fields(withZones(40, 5, 21))).toEqual(['zone:z0'])
  expect(fields(withZones(40, 5, 20))).toEqual([])
})

test('配る枚数の合計がデッキ枚数を超える', () => {
  expect(check(withZones(40, 20, 20, 5))).toEqual([{ field: 'zones', message: '配る枚数の合計（45枚）がデッキ枚数を超えています' }])
})

test('配る枚数の合計がデッキ枚数ちょうどなら誤りなし', () => {
  expect(check(withZones(40, 20, 20))).toEqual([])
})

test('領域の枚数が誤りなら合計は比較しない', () => {
  expect(fields(withZones(40, 20, 0, 20))).toEqual(['zone:z0'])
})

test('グループの枚数と合計', () => {
  const g = (...counts: number[]) => ({ ...base, groups: counts.map((count, i) => ({ id: `g${i}`, name: 'g', count })), patterns: [] })
  expect(check(g(-1))).toEqual([{ field: 'group:g0', message: '枚数は 0 以上の整数で入力してください' }])
  expect(fields(g(1.5))).toEqual(['group:g0'])
  expect(fields(g(NaN, 50))).toEqual(['group:g0'])
  expect(check(g(30, 11))).toEqual([{ field: 'groups', message: 'グループの合計（41枚）がデッキ枚数を超えています' }])
  expect(fields(g(30, 10))).toEqual([])
})

test('OTHER と DECK を使う条件、存在しない参照、成立しえない条件は誤りなし', () => {
  expect(fields(withCond({ groupId: OTHER, zoneId: DECK }))).toEqual([])
  expect(fields(withCond({ groupId: 'none', min: -1 }))).toEqual([])
  expect(fields(withCond({ zoneId: 'none', min: -1 }))).toEqual([])
  expect(fields(withCond({ min: 5, max: null }))).toEqual([])
})

test('条件の最小・最大', () => {
  const msg = '条件は 0 以上の整数で入力してください'
  expect(check(withCond({ min: NaN }))).toEqual([{ field: 'condition:c1', message: msg }])
  expect(fields(withCond({ min: 1.5 }))).toEqual(['condition:c1'])
  expect(fields(withCond({ min: -1 }))).toEqual(['condition:c1'])
  expect(fields(withCond({ max: -1 }))).toEqual(['condition:c1'])
  expect(fields(withCond({ max: NaN }))).toEqual(['condition:c1'])
  expect(check(withCond({ min: 3, max: 2 }))).toEqual([{ field: 'condition:c1', message: '「以上」は「以下」より大きくできません' }])
  expect(fields(withCond({ min: 2, max: 2 }))).toEqual([])
})

test('誤りの順序はデッキ・初手・領域・グループ・条件', () => {
  const input: TableInput = {
    deckSize: 0, handSize: 0, zones: [{ id: 'z', name: 'z', size: 0 }],
    groups: [{ id: 'A', name: 'A', count: -1 }],
    patterns: [{ id: 'p', name: 'p', conditions: [cond({ min: -1 })] }],
  }
  expect(fields(input)).toEqual(['deckSize', 'handSize', 'zone:z', 'group:A', 'condition:c1'])
})
