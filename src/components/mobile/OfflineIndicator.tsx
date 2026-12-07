'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { WifiOff, Wifi, AlertCircle } from 'lucide-react'

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = React.useState(true)
  const [wasOffline, setWasOffline] = React.useState(false)

  React.useEffect(() => {
    const updateOnlineStatus = () => {
      const online = navigator.onLine
      setIsOnline(online)
      if (!online) {
        setWasOffline(true)
      }
    }

    updateOnlineStatus()
    window.addEventListener('online', updateOnlineStatus)
    window.addEventListener('offline', updateOnlineStatus)

    return () => {
      window.removeEventListener('online', updateOnlineStatus)
      window.removeEventListener('offline', updateOnlineStatus)
    }
  }, [])

  // Don't show anything if online and never was offline
  if (isOnline && !wasOffline) return null

  return (
    <div
      className={cn(
        'fixed top-0 left-0 right-0 z-50 px-4 py-2 transition-all duration-300',
        isOnline ? 'bg-green-500' : 'bg-amber-500',
        'animate-slide-in-from-top'
      )}
      role="status"
      aria-live="polite"
    >
      <div className="max-w-screen-xl mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-white text-sm font-medium">
          {isOnline ? (
            <>
              <Wifi className="h-4 w-4" />
              <span>Conexión restablecida - Sincronizando...</span>
            </>
          ) : (
            <>
              <WifiOff className="h-4 w-4" />
              <span>Sin conexión - Modo offline activado</span>
            </>
          )}
        </div>
        {!isOnline && (
          <AlertCircle className="h-4 w-4 text-white/80 animate-pulse" />
        )}
      </div>
    </div>
  )
}