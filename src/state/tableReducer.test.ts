import { expect, test } from 'vitest'
import { DECK, HAND, OTHER } from '@/calc/model'
import type { TableInput } from '@/calc/model'
import { displayName, initialTable, tableReducer } from '@/state/tableReducer'
import type { TableAction } from '@/state/tableReducer'

const run = (s: TableInput, ...actions: TableAction[]) => actions.reduce(tableReducer, s)

test('初期状態', () => {
  expect(initialTable).toMatchObject({ deckSize: 40, handSize: 5, zones: [] })
  expect(initialTable.groups).toMatchObject([{ name: '', count: 0 }])
  expect(initialTable.patterns).toMatchObject([{ name: '', conditions: [] }])
})
test('デッキ枚数・初手枚数は入力のまま保存する（NaN も可）', () => {
  const s = run(initialTable, { type: 'setDeckSize', value: NaN }, { type: 'setHandSize', value: 7 })
  expect(s.deckSize).toBeNaN()
  expect(s.handSize).toBe(7)
})
test('各上限で追加しない', () => {
  let s = initialTable
  for (let i = 0; i < 20; i++) s = run(s, { type: 'addZone' }, { type: 'addGroup' }, { type: 'addPattern' })
  expect([s.zones.length, s.groups.length, s.patterns.length]).toEqual([3, 10, 6])
  const p = s.patterns[0]
  for (let i = 0; i < 20; i++) s = run(s, { type: 'addCondition', patternId: p.id })
  expect(s.patterns[0].conditions).toHaveLength(10)
  expect(s.patterns[1].conditions).toHaveLength(0)
})
test('新しい領域・グループ・パターン・条件の既定値', () => {
  const s = run(initialTable, { type: 'addZone' }, { type: 'addCondition', patternId: initialTable.patterns[0].id })
  expect(s.zones[0]).toMatchObject({ name: '', size: 5 })
  expect(s.patterns[0].conditions[0]).toMatchObject({
    groupId: s.groups[0].id, zoneId: HAND, min: 1, max: null,
  })
})
test('最後のグループ・最後のパターンは消せず、領域は 0 個まで消せる', () => {
  expect(run(initialTable, { type: 'removeGroup', id: initialTable.groups[0].id })).toBe(initialTable)
  expect(run(initialTable, { type: 'removePattern', id: initialTable.patterns[0].id })).toBe(initialTable)
  const s = run(initialTable, { type: 'addZone' })
  expect(run(s, { type: 'removeZone', id: s.zones[0].id }).zones).toEqual([])
})
test('領域を消すと、その条件が全パターンから消え、他は残る', () => {
  let s = run(initialTable, { type: 'addZone' }, { type: 'addPattern' })
  const z = s.zones[0].id
  for (const p of s.patterns) s = run(s, { type: 'addCondition', patternId: p.id }, { type: 'addCondition', patternId: p.id })
  const keep = s.patterns[0].conditions[1]
  s = run(s, { type: 'updateCondition', patternId: s.patterns[0].id, conditionId: s.patterns[0].conditions[0].id, patch: { zoneId: z } },
    { type: 'updateCondition', patternId: s.patterns[1].id, conditionId: s.patterns[1].conditions[0].id, patch: { zoneId: z } })
  s = run(s, { type: 'removeZone', id: z })
  expect(s.patterns[0].conditions).toEqual([keep])
  expect(s.patterns[1].conditions).toHaveLength(1)
  expect(s.patterns[1].conditions[0].zoneId).toBe(HAND)
})
test('グループを消すと、その条件が全パターンから消え、他は残る', () => {
  let s = run(initialTable, { type: 'addGroup' }, { type: 'addPattern' })
  const [g1, g2] = s.groups
  for (const p of s.patterns) s = run(s, { type: 'addCondition', patternId: p.id }, { type: 'addCondition', patternId: p.id })
  s = run(s, { type: 'updateCondition', patternId: s.patterns[1].id, conditionId: s.patterns[1].conditions[1].id, patch: { groupId: g2.id } })
  s = run(s, { type: 'removeGroup', id: g2.id })
  expect(s.groups.map(g => g.id)).toEqual([g1.id])
  expect(s.patterns[0].conditions).toHaveLength(2)
  expect(s.patterns[1].conditions).toHaveLength(1)
})
test('updateCondition：領域を DECK や既存の領域に、グループを OTHER に変えられる', () => {
  let s = run(initialTable, { type: 'addZone' })
  const p = s.patterns[0].id
  s = run(s, { type: 'addCondition', patternId: p })
  const c = s.patterns[0].conditions[0].id
  const patch = (x: object) => ({ type: 'updateCondition', patternId: p, conditionId: c, patch: x }) as TableAction
  s = run(s, patch({ zoneId: DECK, groupId: OTHER, min: NaN, max: 3 }))
  expect(s.patterns[0].conditions[0]).toMatchObject({ zoneId: DECK, groupId: OTHER, max: 3 })
  expect(s.patterns[0].conditions[0].min).toBeNaN()
  s = run(s, patch({ zoneId: s.zones[0].id }))
  expect(s.patterns[0].conditions[0].zoneId).toBe(s.zones[0].id)
})
test('updateCondition：存在しないグループ・領域は拒否する', () => {
  const s = run(initialTable, { type: 'addCondition', patternId: initialTable.patterns[0].id })
  const c = s.patterns[0].conditions[0].id
  const p = s.patterns[0].id
  expect(run(s, { type: 'updateCondition', patternId: p, conditionId: c, patch: { groupId: 'x' } })).toBe(s)
  expect(run(s, { type: 'updateCondition', patternId: p, conditionId: c, patch: { zoneId: 'x' } })).toBe(s)
})
test('名前・枚数の更新と、パターン・条件の削除', () => {
  let s = run(initialTable, { type: 'addZone' })
  s = run(s, { type: 'updateZone', id: s.zones[0].id, patch: { name: 'シールド', size: 3 } },
    { type: 'updateGroup', id: s.groups[0].id, patch: { count: 4 } },
    { type: 'renamePattern', id: s.patterns[0].id, name: 'A' },
    { type: 'addCondition', patternId: s.patterns[0].id })
  expect(s.zones[0]).toMatchObject({ name: 'シールド', size: 3 })
  expect(s.groups[0].count).toBe(4)
  expect(s.patterns[0].name).toBe('A')
  s = run(s, { type: 'removeCondition', patternId: s.patterns[0].id, conditionId: s.patterns[0].conditions[0].id })
  expect(s.patterns[0].conditions).toEqual([])
  s = run(s, { type: 'addPattern' })
  expect(run(s, { type: 'removePattern', id: s.patterns[1].id }).patterns).toHaveLength(1)
})
test('存在しない id は同じ参照を返す', () => {
  const s = run(initialTable, { type: 'addCondition', patternId: initialTable.patterns[0].id })
  const p = s.patterns[0].id
  for (const a of [
    { type: 'removeZone', id: 'x' }, { type: 'updateZone', id: 'x', patch: { size: 1 } },
    { type: 'removeGroup', id: 'x' }, { type: 'updateGroup', id: 'x', patch: { count: 1 } },
    { type: 'removePattern', id: 'x' }, { type: 'renamePattern', id: 'x', name: 'a' },
    { type: 'addCondition', patternId: 'x' }, { type: 'removeCondition', patternId: 'x', conditionId: 'y' },
    { type: 'removeCondition', patternId: p, conditionId: 'y' },
    { type: 'updateCondition', patternId: 'x', conditionId: 'y', patch: { min: 0 } },
    { type: 'updateCondition', patternId: p, conditionId: 'y', patch: { min: 0 } },
  ] as TableAction[]) expect(tableReducer(s, a)).toBe(s)
})
test('前の状態を書き換えない', () => {
  const s = run(initialTable, { type: 'addZone' }, { type: 'addGroup' }, { type: 'addCondition', patternId: initialTable.patterns[0].id })
  const before = structuredClone(s)
  const p = s.patterns[0]
  for (const a of [
    { type: 'setDeckSize', value: 9 }, { type: 'addZone' }, { type: 'removeZone', id: s.zones[0].id },
    { type: 'updateZone', id: s.zones[0].id, patch: { size: 1 } }, { type: 'removeGroup', id: s.groups[1].id },
    { type: 'updateGroup', id: s.groups[0].id, patch: { name: 'a' } }, { type: 'addPattern' },
    { type: 'renamePattern', id: p.id, name: 'a' }, { type: 'addCondition', patternId: p.id },
    { type: 'updateCondition', patternId: p.id, conditionId: p.conditions[0].id, patch: { min: 2 } },
    { type: 'removeCondition', patternId: p.id, conditionId: p.conditions[0].id },
  ] as TableAction[]) {
    tableReducer(s, a)
    expect(s).toEqual(before)
  }
})
test('displayName：空・空白だけの名前は番号つきの表示名', () => {
  expect(displayName({ name: '  ' }, 0, '領域')).toBe('領域1')
  expect(displayName({ name: '' }, 2, 'グループ')).toBe('グループ3')
  expect(displayName({ name: 'A' }, 1, 'パターン')).toBe('A')
})
