import { DECK, HAND, LIMITS, OTHER, type InputError, type TableInput } from '@/calc/model'

const isInt = (n: number) => Number.isInteger(n) // NaN は false になる
const isCount = (n: number) => isInt(n) && n >= 0

/** 入力の誤りを返す。誤りがなければ空の配列。成立しえない条件は誤りにしない */
export function check(input: TableInput): InputError[] {
  const errors: InputError[] = []
  const { deckSize, handSize, zones, groups, patterns } = input

  const deckOk = isInt(deckSize) && deckSize >= 1 && deckSize <= LIMITS.deckMax
  if (!deckOk) {
    errors.push({ field: 'deckSize', message: `デッキ枚数は 1〜${LIMITS.deckMax} の整数で入力してください` })
  }

  const handOk = isInt(handSize) && handSize >= 1 && handSize <= LIMITS.handMax
  if (!handOk) {
    errors.push({ field: 'handSize', message: `初手の枚数は 1〜${LIMITS.handMax} の整数で入力してください` })
  }

  let dealt = handSize
  let sizesOk = handOk
  for (const z of zones) {
    if (isInt(z.size) && z.size >= 1 && z.size <= LIMITS.zoneSizeMax) {
      dealt += z.size
    } else {
      sizesOk = false
      errors.push({ field: `zone:${z.id}`, message: `枚数は 1〜${LIMITS.zoneSizeMax} の整数で入力してください` })
    }
  }
  if (deckOk && sizesOk && dealt > deckSize) {
    errors.push({ field: 'zones', message: `配る枚数の合計（${dealt}枚）がデッキ枚数を超えています` })
  }

  let total = 0
  let countsOk = true
  for (const g of groups) {
    if (isCount(g.count)) {
      total += g.count
    } else {
      countsOk = false
      errors.push({ field: `group:${g.id}`, message: '枚数は 0 以上の整数で入力してください' })
    }
  }
  if (deckOk && countsOk && total > deckSize) {
    errors.push({ field: 'groups', message: `グループの合計（${total}枚）がデッキ枚数を超えています` })
  }

  const groupIds = new Set([OTHER, ...groups.map((g) => g.id)])
  const zoneIds = new Set([HAND, DECK, ...zones.map((z) => z.id)])
  for (const p of patterns) {
    for (const c of p.conditions) {
      if (!groupIds.has(c.groupId) || !zoneIds.has(c.zoneId)) continue // 存在しない参照は無視
      const field = `condition:${c.id}`
      if (!isCount(c.min) || !(c.max === null || isCount(c.max))) {
        errors.push({ field, message: '条件は 0 以上の整数で入力してください' })
      } else if (c.max !== null && c.min > c.max) {
        errors.push({ field, message: '「以上」は「以下」より大きくできません' })
      }
    }
  }
  return errors
}
