import { HAND, LIMITS } from '@/calc/model'
import { displayName } from '@/state/tableReducer'
import { btnCls, FieldErrors, NumberInput, type SectionProps } from '@/ui/fields'
import { zoneColor } from '@/ui/zoneColor'

/** 札の縁と光を領域の色にする */
const cardStyle = (color: string) => ({
  borderColor: color, boxShadow: `0 0 12px color-mix(in srgb, ${color} 40%, transparent)`,
})
const cardCls = 'min-w-0 rounded-xl border bg-field/40 p-2'

export default function ZoneSection({ state, errors, dispatch }: SectionProps) {
  const { deckSize, handSize, zones } = state
  // デッキ・初手・各領域がすべて正しいときだけ、山札の残りを出す
  const ok = !errors.some(e => ['deckSize', 'handSize', 'zones'].includes(e.field) || e.field.startsWith('zone:'))
  const rest = deckSize - handSize - zones.reduce((sum, z) => sum + z.size, 0)
  return (
    <section aria-labelledby="zones-h" className="space-y-2">
      <h2 id="zones-h" className="tracking-widest text-muted">① 領域</h2>
      <label className="flex items-center gap-1">
        デッキ
        <NumberInput label="デッキ枚数" value={deckSize} errors={errors} field="deckSize"
          onChange={value => dispatch({ type: 'setDeckSize', value })} />
        枚
      </label>
      <FieldErrors errors={errors} field="deckSize" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <div className={cardCls} style={cardStyle(zoneColor(state, 'deck'))}>
          <p className="text-sm text-muted">山札（残り）</p>
          <p className="text-2xl font-bold">{ok ? `${rest} 枚（自動）` : '—'}</p>
        </div>
        <div className={cardCls} style={cardStyle(zoneColor(state, HAND))}>
          <p className="text-sm text-zone-hand">初手</p>
          <NumberInput label="初手の枚数" value={handSize} errors={errors} field="handSize"
            onChange={value => dispatch({ type: 'setHandSize', value })} />
          <FieldErrors errors={errors} field="handSize" />
        </div>
        {zones.map((z, i) => {
          const name = displayName(z, i, '領域')
          return (
            <div key={z.id} className={cardCls} style={cardStyle(zoneColor(state, z.id))}>
              <input type="text" aria-label={`領域${i + 1}の名前`} placeholder="例：シールド" value={z.name}
                onChange={e => dispatch({ type: 'updateZone', id: z.id, patch: { name: e.target.value } })}
                className="w-full rounded-md border border-line bg-field px-1.5 py-0.5 text-sm" />
              <NumberInput label={`${name}の枚数`} value={z.size} errors={errors} field={`zone:${z.id}`}
                onChange={size => dispatch({ type: 'updateZone', id: z.id, patch: { size } })} />
              <button type="button" aria-label={`${name}を削除`} className={`${btnCls} ml-1`}
                onClick={() => dispatch({ type: 'removeZone', id: z.id })}>削除</button>
              <FieldErrors errors={errors} field={`zone:${z.id}`} />
            </div>
          )
        })}
      </div>
      <FieldErrors errors={errors} field="zones" />
      <button type="button" disabled={zones.length >= LIMITS.zoneMax} className={btnCls}
        onClick={() => dispatch({ type: 'addZone' })}>領域を追加</button>
    </section>
  )
}
