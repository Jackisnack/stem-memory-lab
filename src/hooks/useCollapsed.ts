import { useCallback, useState } from 'react'

/** Which named groups on a page are folded away, remembered per page in localStorage. */
export function useCollapsed(storageKey: string) {
  const key = `stem-collapsed:${storageKey}`
  const [closed, setClosed] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(key)
      return new Set(raw ? (JSON.parse(raw) as string[]) : [])
    } catch {
      return new Set()
    }
  })
  const save = useCallback((next: Set<string>) => {
    try {
      localStorage.setItem(key, JSON.stringify([...next]))
    } catch {
      /* private mode or full storage: the state still works for this visit */
    }
    return next
  }, [key])

  return {
    isClosed: (name: string) => closed.has(name),
    toggle: (name: string) => setClosed((c) => {
      const n = new Set(c)
      if (!n.delete(name)) n.add(name)
      return save(n)
    }),
    /** fold or unfold every group in `names` */
    setAll: (names: string[], fold: boolean) => setClosed(() => save(new Set(fold ? names : []))),
    /** show only `name`: every other group in `names` is folded */
    only: (name: string, names: string[]) => setClosed(() => save(new Set(names.filter((n) => n !== name)))),
  }
}
