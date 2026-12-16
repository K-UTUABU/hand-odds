import { expect, test } from 'vitest'
import { simulate } from '@/calc/deal'
import { DECK, HAND, OTHER, type Condition, type Pattern, type TableInput } from '@/calc/model'

const g = (id: string, count: number) => ({ id, name: id, count })
const z = (id: string, size: number) => ({ id, name: id, size })
const c = (groupId: string, zoneId: string, min: number, max: number | null = null): Condition =>
  ({ id: `${groupId}-${zoneId}-${min}-${max}`, groupId, zoneId, min, max })
const p = (id: string, conditions: Condition[]): Pattern => ({ id, name: id, conditions })
/** テストでは標準誤差の4倍まで許す */
const width = (prob: number, trials: number) => 4 * Math.sqrt(prob * (1 - prob) / trials) + 1e-12
const choose = (n: number, k: number) => {
  let r = 1
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1)
  return r
}

test('同じ種なら同じ結果、違う種なら違う結果', () => {
  const input: TableInput = { deckSize: 40, handSize: 5, zones: [z('s', 5)], groups: [g('a', 8)],
    patterns: [p('p1', [c('a', 's', 1)])] }
  const run = (seed: number) => simulate(input, { trials: 10_000, seed })
  expect(run(1)).toEqual(run(1))
  expect(run(1)).not.toEqual(run(2))
})

test('条件なしは 1 ちょうど、成立しえない条件は 0 ちょうど', () => {
  const input: TableInput = { deckSize: 40, handSize: 5, zones: [z('s', 5)], groups: [g('a', 4)],
    patterns: [p('p1', [c('a', HAND, 5)]), p('p2', []), p('p3', [c('a', 's', 0, 0), c('a', 's', 1)])] }
  const r = simulate(input, { trials: 1_000, seed: 1 })
  expect(r.patterns).toEqual([0, 1, 0])
  expect(r.any).toBe(1)
})

test('存在しないグループ・領域を指す条件は無視する', () => {
  const input: TableInput = { deckSize: 20, handSize: 5, zones: [], groups: [g('a', 4)],
    patterns: [p('p1', [c('nope', HAND, 99), c('a', 'nope', 99)])] }
  expect(simulate(input, { trials: 100, seed: 1 }).patterns).toEqual([1])
})

test('対称性：初手と同じ枚数の領域で、同じ確率になる', () => {
  const input: TableInput = { deckSize: 40, handSize: 5, zones: [z('s', 5)], groups: [g('a', 4)],
    patterns: [p('hand', [c('a', HAND, 1)]), p('zone', [c('a', 's', 1)])] }
  const trials = 200_000
  const expected = 1 - choose(36, 5) / choose(40, 5)
  const r = simulate(input, { trials, seed: 11 })
  r.patterns.forEach((v) => expect(Math.abs(v - expected)).toBeLessThanOrEqual(width(expected, trials)))
})

test('「1 枚以上」と「0 枚以下」の和は 1 ちょうど', () => {
  const input: TableInput = { deckSize: 40, handSize: 5, zones: [z('s', 5)], groups: [g('a', 4)],
    patterns: [p('ge', [c('a', 's', 1)]), p('le', [c('a', 's', 0, 0)])] }
  const r = simulate(input, { trials: 50_000, seed: 3 })
  expect(r.patterns[0] + r.patterns[1]).toBe(1)
})

test('総当たりとの一致（デッキ 8・初手 2・領域 2）', () => {
  // 各カードのグループ：A 2・B 3・その他 3
  const cards = ['a', 'a', 'b', 'b', 'b', OTHER, OTHER, OTHER]
  const input: TableInput = { deckSize: 8, handSize: 2, zones: [z('s', 2)], groups: [g('a', 2), g('b', 3)],
    patterns: [
      p('p1', [c('a', HAND, 1)]),
      p('p2', [c('b', 's', 2)]),
      p('p3', [c(OTHER, DECK, 2)]),
      p('p4', [c('a', HAND, 1), c('b', 's', 1)]),
    ] }
  const count = (idx: number[], group: string) => idx.filter((i) => cards[i] === group).length
  const holds = [
    (h: number[]) => count(h, 'a') >= 1,
    (_h: number[], s: number[]) => count(s, 'b') >= 2,
    (h: number[], s: number[]) => 3 - count(h, OTHER) - count(s, OTHER) >= 2,
    (h: number[], s: number[]) => count(h, 'a') >= 1 && count(s, 'b') >= 1,
  ]
  const hits = [0, 0, 0, 0]
  let anyHits = 0
  let deals = 0
  for (let h1 = 0; h1 < 8; h1++) for (let h2 = h1 + 1; h2 < 8; h2++) {
    const rest = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => i !== h1 && i !== h2)
    for (let a = 0; a < rest.length; a++) for (let b = a + 1; b < rest.length; b++) {
      const hand = [h1, h2]
      const zone = [rest[a], rest[b]]
      deals++
      const r = holds.map((f) => f(hand, zone))
      r.forEach((ok, k) => { if (ok) hits[k]++ })
      if (r.some(Boolean)) anyHits++
    }
  }
  expect(deals).toBe(420)
  const trials = 200_000
  const s = simulate(input, { trials, seed: 21 })
  const exp = [...hits, anyHits].map((h) => h / deals)
  ;[...s.patterns, s.any].forEach((v, k) =>
    expect(Math.abs(v - exp[k])).toBeLessThanOrEqual(width(exp[k], trials)))
})

test('山札ちょうど 0 枚でも動く', () => {
  const input: TableInput = { deckSize: 10, handSize: 5, zones: [z('s', 5)], groups: [g('a', 3)],
    patterns: [p('p1', [c('a', DECK, 1)]), p('p2', [c('a', DECK, 0, 0)])] }
  expect(simulate(input, { trials: 1_000, seed: 1 }).patterns).toEqual([0, 1])
})

test('上限いっぱいの入力で 10 万回が 1 秒以内', () => {
  const groups = Array.from({ length: 10 }, (_, i) => g(`g${i}`, 9))
  const zones = [z('z1', 20), z('z2', 20), z('z3', 20)]
  const places = [HAND, 'z1', 'z2', 'z3', DECK]
  const patterns = Array.from({ length: 6 }, (_, i) => p(`p${i}`,
    Array.from({ length: 10 }, (_, j) => ({ ...c(`g${j}`, places[(i + j) % 5], 0, 9), id: `c${i}-${j}` }))))
  const input: TableInput = { deckSize: 100, handSize: 20, zones, groups, patterns }
  const start = performance.now()
  simulate(input, { trials: 100_000, seed: 1 })
  const ms = performance.now() - start
  expect(ms).toBeLessThan(1000)
})

test('領域が 2 つ以上でも、初手・各領域・山札の確率が手計算に一致する', () => {
  const trials = 200_000
  const check = (zones: ReturnType<typeof z>[], place: string, expected: number, seed: number) => {
    const input: TableInput = { deckSize: 40, handSize: 5, zones, groups: [g('a', 4)],
      patterns: [p('p1', [c('a', place, 1)])] }
    const v = simulate(input, { trials, seed }).patterns[0]
    expect(Math.abs(v - expected)).toBeLessThanOrEqual(width(expected, trials))
  }
  const five = 1 - choose(36, 5) / choose(40, 5)
  const two = [z('s1', 5), z('s2', 5)]
  check(two, 's2', five, 31) // 領域 1 → 領域 2 の境界
  check(two, 's1', five, 32)
  check(two, HAND, five, 33)
  check(two, DECK, 1 - choose(36, 25) / choose(40, 25), 34) // 山札は 40 − 15 = 25 枚
  check([...two, z('s3', 5)], 's3', five, 35) // 最後の領域の境界
})
