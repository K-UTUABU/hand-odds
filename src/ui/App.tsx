import { useReducer } from 'react'
import { check } from '@/calc/check'
import { initialTable, tableReducer } from '@/state/tableReducer'
import GroupSection from '@/ui/GroupSection'
import PatternSection from '@/ui/PatternSection'
import ResultPanel from '@/ui/ResultPanel'
import ZoneSection from '@/ui/ZoneSection'

const panelCls = 'space-y-4 rounded-2xl border border-line bg-panel/80 p-4'

export default function App() {
  const [state, dispatch] = useReducer(tableReducer, initialTable)
  const errors = check(state)
  const props = { state, errors, dispatch }
  return (
    <main className="mx-auto max-w-[1100px] p-4">
      <header className="mb-4">
        <p className="text-xl font-bold tracking-[0.3em] text-accent" aria-hidden="true">HAND ODDS</p>
        <h1 className="text-muted">初手の確率計算</h1>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        <div className={panelCls}>
          <ZoneSection {...props} />
          <GroupSection {...props} />
          <PatternSection {...props} />
        </div>
        <section aria-labelledby="result-h" className={`${panelCls} self-start`}>
          <h2 id="result-h" className="tracking-widest text-muted">結果</h2>
          <ResultPanel input={state} hasErrors={errors.length > 0} />
        </section>
      </div>
    </main>
  )
}
