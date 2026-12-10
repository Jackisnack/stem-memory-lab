import { useEffect, useState } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type Listener = () => void
const state = { offlineReady: false, needRefresh: false, installEvent: null as BeforeInstallPromptEvent | null, installed: false }
const listeners = new Set<Listener>()
const emit = () => listeners.forEach((l) => l())

export const pwaStore = {
  setOfflineReady(v: boolean) {
    state.offlineReady = v
    emit()
  },
  setNeedRefresh(v: boolean) {
    state.needRefresh = v
    emit()
  },
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    state.installEvent = e as BeforeInstallPromptEvent
    emit()
  })
  window.addEventListener('appinstalled', () => {
    state.installed = true
    state.installEvent = null
    emit()
  })
}

export function usePwa() {
  const [, force] = useState(0)
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine)
  useEffect(() => {
    const l = () => force((n) => n + 1)
    listeners.add(l)
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      listeners.delete(l)
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  const standalone = typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true)
  return {
    online,
    offlineReady: state.offlineReady,
    needRefresh: state.needRefresh,
    canInstall: !!state.installEvent,
    installed: state.installed || standalone,
    async install() {
      const ev = state.installEvent
      if (!ev) return
      await ev.prompt()
      await ev.userChoice
      state.installEvent = null
      emit()
    },
  }
}
