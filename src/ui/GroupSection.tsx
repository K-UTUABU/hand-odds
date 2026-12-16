import { LIMITS } from '@/calc/model'
import { displayName } from '@/state/tableReducer'
import { btnCls, FieldErrors, fieldCls, NumberInput, type SectionProps } from '@/ui/fields'

export default function GroupSection({ state, errors, dispatch }: SectionProps) {
  const { groups, deckSize } = state
  // デッキ枚数・各枚数・合計がすべて正しいときだけ、その他の枚数を出す（誤りのあいだは — と「未定」）
  const ok = !errors.some(e => ['deckSize', 'groups'].includes(e.field) || e.field.startsWith('group:'))
  const other = deckSize - groups.reduce((sum, g) => sum + g.count, 0)
  return (
    <section aria-labelledby="groups-h" className="space-y-1">
      <h2 id="groups-h" className="tracking-widest text-muted">② グループ</h2>
      {groups.map((g, i) => {
        const name = displayName(g, i, 'グループ')
        return (
          <div key={g.id} className="flex flex-wrap items-center gap-2 border-b border-line py-1">
            <input type="text" aria-label={`グループ${i + 1}の名前`} placeholder={`グループ${i + 1}`}
              value={g.name} onChange={e => dispatch({ type: 'updateGroup', id: g.id, patch: { name: e.target.value } })}
              className={`${fieldCls} min-w-0 flex-1`} />
            <NumberInput label={`${name}の枚数`} value={g.count} errors={errors} field={`group:${g.id}`}
              onChange={count => dispatch({ type: 'updateGroup', id: g.id, patch: { count } })} />
            枚
            <button type="button" aria-label={`${name}を削除`} disabled={groups.length <= 1} className={btnCls}
              onClick={() => dispatch({ type: 'removeGroup', id: g.id })}>削除</button>
            <FieldErrors errors={errors} field={`group:${g.id}`} />
          </div>
        )
      })}
      <p className="text-muted">
        {ok ? `その他 ${other} 枚（自動）` : 'その他 — 枚（自動）'}
        {!ok && <span className="sr-only">未定</span>}
      </p>
      <FieldErrors errors={errors} field="groups" />
      <button type="button" disabled={groups.length >= LIMITS.groupMax} className={btnCls}
        onClick={() => dispatch({ type: 'addGroup' })}>グループを追加</button>
    </section>
  )
}
