import { DECK, HAND, OTHER, type Condition, type Pattern } from '@/calc/model'
import { displayName } from '@/state/tableReducer'
import { btnCls, FieldErrors, fieldCls, NumberInput, type SectionProps } from '@/ui/fields'
import { zoneColor } from '@/ui/zoneColor'
import { maxFromInput } from '@/ui/numberInput'

type Props = SectionProps & { pattern: Pattern; pName: string; condition: Condition; index: number }

/** 「[グループ] を [領域] に [最小] 枚以上 [最大] 枚以下」の1行 */
export default function ConditionRow({ state, errors, dispatch, pattern, pName, condition: c, index }: Props) {
  const label = `${pName}・条件${index + 1}`
  const field = `condition:${c.id}`
  const update = (patch: Partial<Omit<Condition, 'id'>>) =>
    dispatch({ type: 'updateCondition', patternId: pattern.id, conditionId: c.id, patch })
  const zones = [
    { id: HAND, name: '初手' },
    ...state.zones.map((z, i) => ({ id: z.id, name: displayName(z, i, '領域') })),
    { id: DECK, name: '山札' },
  ]
  return (
    <div className="flex flex-wrap items-center gap-1 py-1">
      <select aria-label={`${label}のグループ`} value={c.groupId} className={`${fieldCls} max-w-full`}
        onChange={e => update({ groupId: e.target.value })}>
        {state.groups.map((g, i) => <option key={g.id} value={g.id}>{displayName(g, i, 'グループ')}</option>)}
        <option value={OTHER}>その他</option>
      </select>
      を
      <select aria-label={`${label}の領域`} value={c.zoneId} className={`${fieldCls} max-w-full`}
        style={{ borderColor: zoneColor(state, c.zoneId) }} onChange={e => update({ zoneId: e.target.value })}>
        {zones.map(z => (
          <option key={z.id} value={z.id} style={{ color: zoneColor(state, z.id) }}>{`● ${z.name}`}</option>
        ))}
      </select>
      に
      <NumberInput label={`${label}の最小`} value={c.min} errors={errors} field={field} className="w-12"
        onChange={min => update({ min })} />
      <span className="whitespace-nowrap">枚以上</span>
      <NumberInput label={`${label}の最大`} value={c.max} errors={errors} field={field} className="w-12"
        onChange={(v, bad) => update({ max: maxFromInput(v, bad) })} />
      <span className="whitespace-nowrap">枚以下</span>
      <button type="button" aria-label={`${label}を削除`}
        className={`${btnCls} inline-flex min-h-6 min-w-6 items-center justify-center px-1.5 py-1`}
        onClick={() => dispatch({ type: 'removeCondition', patternId: pattern.id, conditionId: c.id })}>×</button>
      <FieldErrors errors={errors} field={field} />
    </div>
  )
}
