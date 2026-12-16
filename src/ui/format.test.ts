import { expect, test } from 'vitest'
import { formatPercent1 } from '@/ui/format'

test.each([[0.42707, '42.7%'], [1, '100.0%'], [0, '0.0%'], [-0, '0.0%'], [0.999999, '100.0%']])(
  'formatPercent1(%s) は %s', (p, text) => { expect(formatPercent1(p)).toBe(text) })
