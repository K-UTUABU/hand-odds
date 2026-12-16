import { HAND, LIMITS } from '@/calc/model'
import { displayName } from '@/state/tableReducer'
import { btnCls, FieldErrors, NumberInput, type SectionProps } from '@/ui/fields'
import { zoneColor } from '@/ui/zoneColor'

/** 札の縁と光を領域の色にする */
const cardStyle = (color: string) => ({
  borderColor: color, boxShadow: `0 0 12px color-mix(in srgb, ${color} 40%, transparent)`,
})
const cardCls = 'flex min-h-28 min-w-0 flex-col rounded-xl border bg-field/40 p-2'
const bigNum = 'w-[4.5rem] text-2xl font-bold'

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
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
        <div className={cardCls} style={cardStyle(zoneColor(state, 'deck'))}>
          <p className="text-sm text-zone-deck">山札（残り）</p>
          <p className="mt-auto" aria-hidden="true">
            <span className="text-3xl font-bold">{ok ? rest : '—'}</span> <span className="text-sm text-muted">枚（自動）</span>
          </p>
          <span className="sr-only">{ok ? `${rest} 枚（自動）` : '未定'}</span>
        </div>
        <div className={cardCls} style={cardStyle(zoneColor(state, HAND))}>
          <p className="text-sm text-zone-hand">初手</p>
          <div className="mt-auto flex items-center gap-1">
            <NumberInput label="初手の枚数" value={handSize} errors={errors} field="handSize" className={bigNum}
              onChange={value => dispatch({ type: 'setHandSize', value })} />
            <span className="text-sm text-muted">枚</span>
          </div>
          <FieldErrors errors={errors} field="handSize" />
        </div>
        {zones.map((z, i) => {
          const name = displayName(z, i, '領域')
          return (
            <div key={z.id} className={cardCls} style={cardStyle(zoneColor(state, z.id))}>
              <div className="flex items-start gap-1">
                <input type="text" aria-label={`領域${i + 1}の名前`} placeholder="例：シールド" value={z.name}
                  onChange={e => dispatch({ type: 'updateZone', id: z.id, patch: { name: e.target.value } })}
                  style={{ color: zoneColor(state, z.id) }}
                  className="min-w-0 flex-1 rounded-md border border-line bg-field px-1.5 py-0.5 text-sm placeholder:text-muted" />
                <button type="button" aria-label={`${name}を削除`} className="inline-flex min-h-6 min-w-6 items-center justify-center px-1.5 py-1 text-sm text-muted underline"
                  onClick={() => dispatch({ type: 'removeZone', id: z.id })}>削除</button>
              </div>
              <div className="mt-auto flex items-center gap-1">
                <NumberInput label={`${name}の枚数`} value={z.size} errors={errors} field={`zone:${z.id}`} className={bigNum}
                  onChange={size => dispatch({ type: 'updateZone', id: z.id, patch: { size } })} />
                <span className="text-sm text-muted">枚</span>
              </div>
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
