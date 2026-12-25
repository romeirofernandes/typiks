import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { LazyMotion, MotionConfig } from 'motion/react'
import './index.css'
import './lib/apply-accent.js'
import App from './App.jsx'
import { UI_TRANSITION } from './lib/ease.js'
import { loadPageAt } from './pages/pages.js'

// Animation features load in their own chunk after first paint.
const loadMotionFeatures = () => import('./lib/motion-features.js').then((mod) => mod.default)

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      gcTime: 5 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: true,
    },
  },
})

// After a deploy, a page that was already open asks for files that are gone. Load the new version, but never in a loop.
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem('typiks:reloaded')) || 0
  if (Date.now() - last < 30_000) return
  event.preventDefault()
  sessionStorage.setItem('typiks:reloaded', String(Date.now()))
  window.location.reload()
})

const draw = () => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <LazyMotion features={loadMotionFeatures} strict={false}>
        {/* reducedMotion="user": with the OS setting on, transforms/layout snap and only fades play.
            transition: anything without its own gets a short strong ease-out, not framer's 300ms tween / bouncy spring */}
        <MotionConfig reducedMotion="user" transition={UI_TRANSITION}>
          <App />
        </MotionConfig>
      </LazyMotion>
    </QueryClientProvider>
  </StrictMode>,
)

// a page that did not come is asked for again while drawing, which also shows what went wrong
loadPageAt(window.location.pathname).then(draw, draw)

// visits are counted on the live site only, once the page is there
if (import.meta.env.PROD) window.addEventListener('load', () => import('./lib/analytics.js').catch(() => {}))
