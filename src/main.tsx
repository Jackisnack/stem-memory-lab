import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App'
import { db, requestPersistence } from './lib/db'
import { syncBuiltin } from './lib/seed'
import { builtinContent } from './content'
import { pwaStore } from './hooks/usePwa'
import { ToastProvider } from './hooks/useToast'

registerSW({
  immediate: true,
  onOfflineReady: () => pwaStore.setOfflineReady(true),
  onNeedRefresh: () => pwaStore.setNeedRefresh(true),
})

async function boot() {
  try {
    await syncBuiltin(db, builtinContent)
    void requestPersistence()
  } catch (e) {
    console.error('Seeding failed', e)
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <HashRouter>
        <ToastProvider>
          <App />
        </ToastProvider>
      </HashRouter>
    </StrictMode>,
  )
}
void boot()
