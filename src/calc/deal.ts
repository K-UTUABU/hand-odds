import { DECK, HAND, OTHER, type Probabilities, type TableInput } from '@/calc/model'

/** 種つきの乱数（0以上1未満） */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * 前提：check(input) が空、かつ trials >= 1（0 だと NaN になる）。
 * 毎回デッキを部分的に混ぜ、先頭から初手、続けて領域の順に配り、成立した割合を返す
 */
export function simulate(
  { deckSize, handSize, zones, groups, patterns }: TableInput,
  { trials, seed }: { trials: number; seed: number },
): Probabilities {
  const random = mulberry32(seed)
  const k = zones.length
  const width = groups.length + 1 // グループの順＋末尾が「その他」
  const rows = k + 2 // 0＝初手、1..k＝領域、k+1＝山札

  // 各カードのグループ番号と、配る位置ごとの行（領域）番号
  const deck = new Int32Array(deckSize).fill(groups.length)
  const total = new Int32Array(width)
  let pos = 0
  groups.forEach((g, i) => { deck.fill(i, pos, pos + g.count); total[i] = g.count; pos += g.count })
  total[groups.length] = deckSize - pos
  const rowAt: number[] = new Array(handSize).fill(0)
  zones.forEach((zone, i) => { for (let n = 0; n < zone.size; n++) rowAt.push(i + 1) })
  const dealt = rowAt.length

  // 条件は先に変換する。存在しない参照は捨て、max の null は Infinity にする
  const groupIndex = new Map<string, number>([[OTHER, groups.length], ...groups.map((g, i): [string, number] => [g.id, i])])
  const rowIndex = new Map<string, number>([[HAND, 0], [DECK, k + 1], ...zones.map((zone, i): [string, number] => [zone.id, i + 1])])
  const compiled = patterns.map((pt) => pt.conditions.flatMap((cd) => {
    const gi = groupIndex.get(cd.groupId)
    const zi = rowIndex.get(cd.zoneId)
    return gi === undefined || zi === undefined ? [] : [{ cell: zi * width + gi, min: cd.min, max: cd.max ?? Infinity }]
  }))

  const counts = new Int32Array(rows * width)
  const hits = patterns.map(() => 0)
  let anyHits = 0
  for (let t = 0; t < trials; t++) {
    counts.fill(0)
    // Fisher–Yates の先頭 dealt 回だけ。配列は並べ替わったままでも、次の試行も一様な無作為抽出になる
    for (let i = 0; i < dealt; i++) {
      const j = i + Math.floor(random() * (deckSize - i))
      const tmp = deck[i]; deck[i] = deck[j]; deck[j] = tmp
      counts[rowAt[i] * width + deck[i]]++
    }
    // 山札の行は「グループの枚数 − 配った枚数」
    for (let gi = 0; gi < width; gi++) {
      let left = total[gi]
      for (let r = 0; r <= k; r++) left -= counts[r * width + gi]
      counts[(k + 1) * width + gi] = left
    }
    let any = false
    for (let pi = 0; pi < compiled.length; pi++) {
      if (compiled[pi].every(({ cell, min, max }) => counts[cell] >= min && counts[cell] <= max)) { hits[pi]++; any = true }
    }
    if (any) anyHits++
  }
  return { patterns: hits.map((h) => h / trials), any: anyHits / trials }
}
