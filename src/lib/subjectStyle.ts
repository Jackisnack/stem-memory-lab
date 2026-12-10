const HUES = [215, 265, 330, 12, 38, 150, 190, 245, 290, 90, 170, 350]
export function subjectColor(order: number, dark = false): string {
  const h = HUES[order % HUES.length]
  return dark ? `hsl(${h} 70% 68%)` : `hsl(${h} 62% 45%)`
}
export const subjectDot = (order: number) => `hsl(${HUES[order % HUES.length]} 62% 52%)`
