import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles.css'

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
if (import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost' && import.meta.env.PROD) navigator.serviceWorker?.register('./sw.js').catch(() => {})
void navigator.storage?.persist?.()
