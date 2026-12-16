import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { simulate } from '@/calc/deal'
import type { Probabilities, TableInput } from '@/calc/model'
import { initialTable } from '@/state/tableReducer'
import ResultPanel from '@/ui/ResultPanel'

const input = (name: string): TableInput => ({
  ...initialTable, patterns: [{ ...initialTable.patterns[0], name }],
})
const result = (p: number, any = p): Probabilities => ({ patterns: [p], any })
const wait = () => act(() => { vi.advanceTimersByTime(300) })

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

test('300 ミリ秒後に種 1・10 万回で 1 回だけ計算し、値を出す', () => {
  const run = vi.fn(() => result(0.42707, 0.5))
  render(<ResultPanel input={input('A')} hasErrors={false} runSimulation={run} />)
  expect(run).not.toHaveBeenCalled()
  wait()
  expect(run).toHaveBeenCalledTimes(1)
  expect(run).toHaveBeenCalledWith(expect.anything(), { trials: 100_000, seed: 1 })
  expect(screen.getByText('42.7%')).toBeInTheDocument()
  expect(screen.getByText('50.0%')).toBeInTheDocument()
  expect(screen.getByText('どれか 1 つでも成立')).toBeInTheDocument()
  expect(screen.getByRole('meter', { name: 'A' })).toHaveAttribute('aria-valuenow', '42.7')
})

test('最初の結果が出るまでは — を出し、aria-busy が付く', () => {
  render(<ResultPanel input={input('A')} hasErrors={false} runSimulation={() => result(0.5)} />)
  expect(screen.getAllByText('—').length).toBeGreaterThan(0)
  expect(screen.getByTestId('results')).toHaveAttribute('aria-busy', 'true')
})

test('300 ミリ秒以内に 3 回変わっても、最後の入力で 1 回だけ計算する', () => {
  const run = vi.fn<typeof simulate>(() => result(0.5))
  const { rerender } = render(<ResultPanel input={input('A')} hasErrors={false} runSimulation={run} />)
  act(() => { vi.advanceTimersByTime(100) })
  const last = input('C')
  rerender(<ResultPanel input={input('B')} hasErrors={false} runSimulation={run} />)
  act(() => { vi.advanceTimersByTime(100) })
  rerender(<ResultPanel input={last} hasErrors={false} runSimulation={run} />)
  wait()
  expect(run).toHaveBeenCalledTimes(1)
  expect(run.mock.calls[0][0]).toBe(last)
})

test('入力が変わってから計算が終わるまで、前の結果が薄く残る', () => {
  const run = vi.fn((i: TableInput) => (i.patterns[0].name === 'A' ? result(0.2, 0.3) : result(0.8, 0.9)))
  const { rerender } = render(<ResultPanel input={input('A')} hasErrors={false} runSimulation={run} />)
  wait()
  expect(screen.getByTestId('results')).toHaveAttribute('aria-busy', 'false')
  rerender(<ResultPanel input={input('B')} hasErrors={false} runSimulation={run} />)
  expect(screen.getByText('20.0%')).toBeInTheDocument()
  expect(screen.getByTestId('results')).toHaveAttribute('aria-busy', 'true')
  expect(screen.getByTestId('results')).toHaveClass('opacity-80')
  wait()
  expect(screen.getByText('80.0%')).toBeInTheDocument()
  expect(screen.getByTestId('results')).toHaveAttribute('aria-busy', 'false')
})

test('もう一度シミュレーションは Date.now() の種ですぐ計算する', () => {
  const run = vi.fn(() => result(0.5))
  render(<ResultPanel input={input('A')} hasErrors={false} runSimulation={run} />)
  wait()
  vi.setSystemTime(new Date(1_800_000_000_000))
  act(() => { fireEvent.click(screen.getByRole('button', { name: 'もう一度シミュレーション' })) })
  expect(run).toHaveBeenCalledTimes(2)
  expect(run).toHaveBeenLastCalledWith(expect.anything(), { trials: 100_000, seed: 1_800_000_000_000 })
})

test('入力に誤りがあると案内を出し、計算しない', () => {
  const run = vi.fn(() => result(0.5))
  render(<ResultPanel input={input('A')} hasErrors runSimulation={run} />)
  wait()
  expect(screen.getByText('入力を直すと、確率が表示されます')).toBeInTheDocument()
  expect(run).not.toHaveBeenCalled()
})

test('誤差は表示中の最大の値から計算する（0.5 と 0.1 のとき ±0.5）', () => {
  render(<ResultPanel input={input('A')} hasErrors={false} runSimulation={() => result(0.5, 0.1)} />)
  wait()
  expect(screen.getByText('10万回のシミュレーション。±0.5 程度の誤差があります。')).toBeInTheDocument()
})

test('入力変更から 300 ミリ秒以内の「もう一度」は、あとから予約の計算に上書きされない', () => {
  const run = vi.fn<typeof simulate>((_i, { seed }) => result(seed === 1 ? 0.2 : 0.7))
  const { rerender } = render(<ResultPanel input={input('A')} hasErrors={false} runSimulation={run} />)
  wait()
  rerender(<ResultPanel input={input('B')} hasErrors={false} runSimulation={run} />)
  act(() => { vi.advanceTimersByTime(100) })
  act(() => { fireEvent.click(screen.getByRole('button', { name: 'もう一度シミュレーション' })) })
  expect(run).toHaveBeenCalledTimes(2)
  act(() => { vi.advanceTimersByTime(300) })
  expect(run).toHaveBeenCalledTimes(2)
  expect(screen.getAllByText('70.0%').length).toBeGreaterThan(0)
})

test('メーターの値は見える文字と同じ丸めで、結果前は値なし・「未計算」', () => {
  render(<ResultPanel input={input('A')} hasErrors={false} runSimulation={() => result(0.0015)} />)
  const meter = screen.getByRole('meter', { name: 'A' })
  expect(meter).not.toHaveAttribute('aria-valuenow')
  expect(meter).toHaveAttribute('aria-valuetext', '未計算')
  wait()
  expect(screen.getAllByText('0.1%').length).toBeGreaterThan(0)
  expect(meter).toHaveAttribute('aria-valuenow', '0.1')
  expect(meter).toHaveAttribute('aria-valuetext', '0.1%')
})

test('計算待ちのあいだ、消したパターンの値が別の名前の下に出ない', () => {
  const two: TableInput = { ...initialTable, patterns: [
    { id: 'p1', name: 'A', conditions: [] }, { id: 'p2', name: 'B', conditions: [] }] }
  const run = vi.fn<typeof simulate>(i => (i.patterns.length === 2 ? { patterns: [0.2, 0.6], any: 0.7 } : { patterns: [0.8], any: 0.9 }))
  const { rerender } = render(<ResultPanel input={two} hasErrors={false} runSimulation={run} />)
  wait()
  rerender(<ResultPanel input={{ ...two, patterns: [two.patterns[1]] }} hasErrors={false} runSimulation={run} />)
  expect(screen.getByRole('meter', { name: 'B' })).toHaveAttribute('aria-valuenow', '60')
  expect(screen.queryByText('20.0%')).not.toBeInTheDocument()
})

test('結果の領域は aria-live="polite"（自動の再計算や再実行を読み上げる）', () => {
  render(<ResultPanel input={input('A')} hasErrors={false} runSimulation={() => result(0.5)} />)
  expect(screen.getByTestId('results')).toHaveAttribute('aria-live', 'polite')
})
