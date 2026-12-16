import type { InputError, TableInput } from '@/calc/model'
import type { TableAction } from '@/state/tableReducer'
import { parseNumberInput } from '@/ui/numberInput'

/** 入力欄・選択欄の共通の見た目 */
export const fieldCls = 'rounded-md border border-line bg-field px-1.5 py-0.5 text-ink placeholder:text-muted aria-invalid:border-danger'
export const btnCls = 'rounded-md border border-line px-2 py-0.5 text-accent disabled:opacity-40'

/** NaN（空欄）は空文字で表示する */
const toText = (v: number | null) => (v === null || Number.isNaN(v) ? '' : v)

/** 欄の誤りメッセージの id。欄の名前から作り、同じ欄に複数あれば連番を付ける */
const errorId = (field: string, index: number) => `err-${field.replace(/[^A-Za-z0-9]/g, '-')}${index === 0 ? '' : `-${index}`}`
const errorIds = (errors: InputError[], field: string) =>
  errors.filter(e => e.field === field).map((_, i) => errorId(field, i)).join(' ') || undefined

type NumberInputProps = {
  label: string
  value: number | null
  onChange: (v: number, badInput: boolean) => void
  errors: InputError[]
  field: string
  className?: string
}

/** 数値の入力欄。空欄は NaN として渡す */
export function NumberInput({ label, value, onChange, errors, field, className = 'w-16' }: NumberInputProps) {
  return (
    <input
      type="number" inputMode="numeric" aria-label={label} aria-invalid={errors.some(e => e.field === field)}
      aria-describedby={errorIds(errors, field)}
      value={toText(value)}
      // React の onChange は値が変わらないと呼ばれない（「-」や「1e」は値が '' のまま）。毎回届く onInput で読む
      onInput={e => {
        const { value, validity } = e.currentTarget
        onChange(parseNumberInput(value, validity.badInput), validity.badInput)
      }}
      onChange={() => {}}
      className={`${className} ${fieldCls}`}
    />
  )
}

/** 指定した欄の誤りを、role="alert" で出す */
export function FieldErrors({ errors, field }: { errors: InputError[]; field: string }) {
  return errors.filter(e => e.field === field).map((e, i) => (
    <p key={e.message} id={errorId(field, i)} role="alert" className="w-full text-sm text-danger">{e.message}</p>
  ))
}

export type SectionProps = { state: TableInput; errors: InputError[]; dispatch: React.Dispatch<TableAction> }
