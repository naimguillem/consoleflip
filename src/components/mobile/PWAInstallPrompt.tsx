'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { Download, X, Smartphone } from 'lucide-react'

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed', platform: string }>
  prompt(): Promise<void>
}

export function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = React.useState<BeforeInstallPromptEvent | null>(null)
  const [showPrompt, setShowPrompt] = React.useState(false)
  const [isIOS, setIsIOS] = React.useState(false)
  const [isInstalled, setIsInstalled] = React.useState(false)
  const [dismissedTime, setDismissedTime] = React.useState<number | null>(null)
  const [now, setNow] = React.useState<number>(0)

  // Initialize time on mount and update every minute
  React.useEffect(() => {
    setNow(Date.now())
    const interval = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(interval)
  }, [])

  // Initialize state without setState in effect
  const isIOSRef = React.useRef(false)
  const isInstalledRef = React.useRef(false)
  const mountedRef = React.useRef(false)

  // Initialize client-only state in useEffect to avoid SSR issues
  React.useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true
      isIOSRef.current = /iPad|iPhone|iPod/.test(navigator.userAgent)
      isInstalledRef.current = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as Navigator & { standalone?: boolean }).standalone === true
      setIsIOS(isIOSRef.current)
      setIsInstalled(isInstalledRef.current)
    }
  }, [])

  const isIOSVal = isIOSRef.current
  const isInstalledVal = isInstalledRef.current

  React.useEffect(() => {
    if (isInstalledVal) return

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
      setTimeout(() => setShowPrompt(true), 10000)
    }

    const handleAppInstalled = () => {
      setIsInstalled(true)
      setShowPrompt(false)
      setDeferredPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [isInstalledVal])

  const handleInstall = async () => {
    if (!deferredPrompt) return
    
    deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    
    if (outcome === 'accepted') {
      setShowPrompt(false)
      setDeferredPrompt(null)
    }
  }

  const handleDismiss = () => {
    setShowPrompt(false)
    setDismissedTime(Date.now())
    localStorage.setItem('pwa-prompt-dismissed', Date.now().toString())
    setDeferredPrompt(null)
  }

  // Don't show if already installed, dismissed recently, or no prompt available
  if (isInstalledVal || !deferredPrompt || !showPrompt) {
    return null
  }

  // Check if dismissed recently
  if (dismissedTime && now - dismissedTime < 7 * 24 * 60 * 60 * 1000) {
    return null
  }

  return (
    <div className={cn(
      'fixed bottom-20 left-4 right-4 z-50 md:hidden',
      'animate-slide-in-from-bottom'
    )}>
      <Card className="shadow-2xl border-primary/20">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Smartphone className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm">Instalar ConsoleFlip</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Añade la app a tu pantalla de inicio para acceso rápido y uso offline
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleDismiss}
              className="text-muted-foreground hover:text-foreground"
              aria-label="Cerrar"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex gap-2 mt-4">
            <Button 
              className="flex-1" 
              onClick={handleInstall}
              size="sm"
            >
              <Download className="h-4 w-4 mr-2" />
              Instalar
            </Button>
            <Button 
              variant="outline" 
              className="flex-1" 
              onClick={handleDismiss}
              size="sm"
            >
              Ahora no
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}