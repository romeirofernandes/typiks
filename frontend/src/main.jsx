import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { LazyMotion } from 'framer-motion'
import './index.css'
import App from './App.jsx'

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

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <LazyMotion features={loadMotionFeatures} strict={false}>
        <App />
      </LazyMotion>
    </QueryClientProvider>
  </StrictMode>,
)