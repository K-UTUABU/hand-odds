import { useCallback, useEffect, useRef, useState } from 'react'
import { simulate } from '@/calc/deal'
import { LIMITS, type Probabilities, type TableInput } from '@/calc/model'

/** 自動の再計算で使う種。同じ入力なら同じ結果になる */
const AUTO_SEED = 1
const DELAY_MS = 300

/**
 * 入力が変わって 300 ミリ秒たったらシミュレーションする。結果は計算した入力と組で持ち、
 * 今の入力と違うあいだは pending（前の結果を残す）。enabled が false（入力に誤り）なら何もしない
 */
export function useSimulation(input: TableInput, enabled: boolean, run: typeof simulate = simulate) {
  const [stored, setStored] = useState<{ input: TableInput; result: Probabilities } | null>(null)

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    if (!enabled) return
    const id = timer.current = setTimeout(() => {
      setStored({ input, result: run(input, { trials: LIMITS.trials, seed: AUTO_SEED }) })
    }, DELAY_MS)
    return () => clearTimeout(id)
  }, [input, enabled, run])

  const rerun = useCallback(() => {
    if (!enabled) return
    clearTimeout(timer.current) // 予約中の自動計算が、このあと結果を上書きしないように
    setStored({ input, result: run(input, { trials: LIMITS.trials, seed: Date.now() }) })
  }, [input, enabled, run])

  if (!enabled) return { result: null, resultInput: null, pending: false, rerun }
  return { result: stored?.result ?? null, resultInput: stored?.input ?? null, pending: !stored || stored.input !== input, rerun }
}
