import { LIMITS } from '@/calc/model'
import { displayName } from '@/state/tableReducer'
import ConditionRow from '@/ui/ConditionRow'
import { btnCls, fieldCls, type SectionProps } from '@/ui/fields'

export default function PatternSection(props: SectionProps) {
  const { state, dispatch } = props
  const { patterns } = state
  return (
    <section aria-labelledby="patterns-h" className="space-y-2">
      <h2 id="patterns-h" className="tracking-widest text-muted">③ 知りたいこと</h2>
      {patterns.map((p, i) => {
        const pName = displayName(p, i, 'パターン')
        return (
          <div key={p.id} className="rounded-xl border border-line p-2">
            <div className="flex items-center gap-2">
              <input type="text" aria-label={`パターン${i + 1}の名前`} placeholder={`パターン${i + 1}`}
                value={p.name} onChange={e => dispatch({ type: 'renamePattern', id: p.id, name: e.target.value })}
                className={`${fieldCls} min-w-0 flex-1 font-bold`} />
              <button type="button" aria-label={`${pName}を削除`} disabled={patterns.length <= 1} className={btnCls}
                onClick={() => dispatch({ type: 'removePattern', id: p.id })}>削除</button>
            </div>
            {p.conditions.map((c, j) => (
              <ConditionRow key={c.id} {...props} pattern={p} pName={pName} condition={c} index={j} />
            ))}
            <button type="button" disabled={p.conditions.length >= LIMITS.conditionMax} className={btnCls}
              onClick={() => dispatch({ type: 'addCondition', patternId: p.id })}
              aria-label={`${pName}に条件を追加`}>＋ 条件を追加</button>
          </div>
        )
      })}
      <button type="button" disabled={patterns.length >= LIMITS.patternMax} className={btnCls}
        onClick={() => dispatch({ type: 'addPattern' })}>パターンを追加</button>
    </section>
  )
}
