import { useEffect } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AppLayout from '@/components/layout/AppLayout'
import Dashboard from '@/pages/Dashboard'
import HeartPage from '@/pages/HeartPage'
import SleepPage from '@/pages/SleepPage'
import WorkoutsPage from '@/pages/WorkoutsPage'
import AIPage from '@/pages/AIPage'
import SettingsPage from '@/pages/SettingsPage'
import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'

const qc = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60_000,
      retry: 1,
    },
  },
})

export default function App() {
  useEffect(() => {
    async function configureStatusBar() {
      if (Capacitor.isNativePlatform()) {
        try {
          await StatusBar.setBackgroundColor({ color: '#0E1116' })
          await StatusBar.setStyle({ style: Style.Dark })
        } catch (err) {
          console.error('Failed to configure status bar:', err)
        }
      }
    }
    configureStatusBar()
  }, [])

  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="heart" element={<HeartPage />} />
            <Route path="sleep" element={<SleepPage />} />
            <Route path="workouts" element={<WorkoutsPage />} />
            <Route path="ai" element={<AIPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
