/** 確率（0〜1）を百分率で小数第1位まで。-0 は 0.0% */
export function formatPercent1(p: number): string {
  return `${(p * 100 + 0).toFixed(1)}%`
}
