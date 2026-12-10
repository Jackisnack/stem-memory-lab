import { useEffect, useState } from 'react'

export interface WorksheetEntry {
  /** path of the worksheet PDF, relative to /worksheets/ */
  file: string
  /** path of the answer-key PDF */
  key: string
  exercises: number
  pages: number
  keyPages: number
}

export interface WorksheetManifest {
  generated: string
  paper: string
  subjects: Record<string, { pack?: WorksheetEntry; topics: Record<string, WorksheetEntry> }>
}

export const worksheetUrl = (file: string) => new URL(`worksheets/${file}`, document.baseURI).href

let cached: Promise<WorksheetManifest | null> | null = null
export function loadManifest(): Promise<WorksheetManifest | null> {
  if (!cached) {
    cached = fetch(new URL('worksheets/manifest.json', document.baseURI).href)
      .then((r) => (r.ok ? (r.json() as Promise<WorksheetManifest>) : null))
      .catch(() => null)
  }
  return cached
}

export function useWorksheetManifest(): { manifest: WorksheetManifest | null; loading: boolean } {
  const [state, setState] = useState<{ manifest: WorksheetManifest | null; loading: boolean }>({ manifest: null, loading: true })
  useEffect(() => {
    let live = true
    void loadManifest().then((m) => live && setState({ manifest: m, loading: false }))
    return () => {
      live = false
    }
  }, [])
  return state
}
