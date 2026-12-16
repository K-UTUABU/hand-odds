import { HAND, type TableInput } from '@/calc/model'

/** 領域の色。初手は青、追加した領域は紫・緑・橙の順、山札は灰 */
const ADDED_ZONE_COLORS = ['var(--color-zone-1)', 'var(--color-zone-2)', 'var(--color-zone-3)']
export function zoneColor(state: TableInput, zoneId: string): string {
  if (zoneId === HAND) return 'var(--color-zone-hand)'
  const i = state.zones.findIndex(z => z.id === zoneId)
  return i < 0 ? 'var(--color-zone-deck)' : ADDED_ZONE_COLORS[i]
}
