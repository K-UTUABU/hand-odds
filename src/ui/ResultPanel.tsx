import { LIMITS, type Probabilities, type TableInput } from '@/calc/model'
import { displayName } from '@/state/tableReducer'
import { btnCls } from '@/ui/fields'
import { formatPercent1 } from '@/ui/format'
import { useSimulation } from '@/ui/useSimulation'
import type { simulate } from '@/calc/deal'

type Props = { input: TableInput; hasErrors: boolean; runSimulation?: typeof simulate }

const cardCls = 'rounded-xl border p-3'
const gradient = 'bg-linear-to-r from-[#7aa2ff] to-[#c084fc]'

/** 3 標準誤差（百分率）。表示中の値のうち誤差が最大のものを使う */
const margin = (r: Probabilities) =>
  Math.max(...[...r.patterns, r.any].map(p => 3 * Math.sqrt(p * (1 - p) / LIMITS.trials) * 100))

/** value は見える文字（formatPercent1）と同じ丸めで読み上げる。無いときは値を持たない */
function Bar({ value, name, first }: { value: number | undefined; name: string; first: boolean }) {
  const label = value === undefined ? undefined : formatPercent1(value)
  return (
    <div role="meter" aria-label={name} aria-valuemin={0} aria-valuemax={100}
      aria-valuenow={label === undefined ? undefined : Number(label.replace('%', ''))}
      aria-valuetext={label ?? '未計算'} className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
      <div className={`h-full rounded-full ${first ? gradient : 'bg-accent'}`} style={{ width: `${(value ?? 0) * 100}%` }} />
    </div>
  )
}

export default function ResultPanel({ input, hasErrors, runSimulation }: Props) {
  const { result, resultInput, pending, rerun } = useSimulation(input, !hasErrors, runSimulation)
  if (hasErrors) return <p className="text-muted">入力を直すと、確率が表示されます</p>
  const text = (p: number | undefined) => (p === undefined ? '—' : formatPercent1(p))
  return (
    <div>
      <div data-testid="results" aria-busy={pending} aria-live="polite" className={`space-y-3 ${pending ? 'opacity-80' : ''}`}>
        {input.patterns.map((p, i) => {
          const name = displayName(p, i, 'パターン')
          const first = i === 0
          // 計算待ちのあいだは前の入力の結果なので、パターンの番号ではなく id で対応づける
          const value = result?.patterns[resultInput?.patterns.findIndex(q => q.id === p.id) ?? -1]
          return (
            <div key={p.id} className={`${cardCls} ${first ? 'border-[#c084fc] bg-[#c084fc]/10 shadow-[0_0_12px_rgba(192,132,252,0.4)]' : 'border-line'}`}>
              <p className="text-sm text-muted">{name}</p>
              <p className={`font-bold ${first ? `text-4xl ${gradient} bg-clip-text text-transparent` : 'text-3xl'}`}>
                {text(value)}
              </p>
              <Bar value={value} name={name} first={first} />
            </div>
          )
        })}
        <div className={`${cardCls} border-dashed border-line`}>
          <p className="text-sm text-muted">どれか 1 つでも成立</p>
          <p className="text-3xl font-bold">{text(result?.any)}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-muted">
        {result ? `10万回のシミュレーション。±${margin(result).toFixed(1)} 程度の誤差があります。` : '10万回のシミュレーション。'}
      </p>
      <button type="button" className={`${btnCls} mt-1 border-0 px-0`} onClick={rerun}>
        <span aria-hidden="true">↻ </span>もう一度シミュレーション
      </button>
    </div>
  )
}
