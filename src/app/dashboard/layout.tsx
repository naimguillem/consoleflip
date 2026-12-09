'use client'

export const dynamic = 'force-dynamic'

import * as React from 'react'
import { usePathname } from 'next/navigation'
import { ThemeProvider } from '@/components/dashboard/theme-provider'
import { Sidebar } from '@/components/dashboard/sidebar'
import { Header } from '@/components/dashboard/header'
import { BottomNavigation } from '@/components/mobile/BottomNavigation'
import { FloatingActionButton } from '@/components/mobile/FloatingActionButton'
import { PWAInstallPrompt } from '@/components/mobile/PWAInstallPrompt'
import { OfflineIndicator } from '@/components/mobile/OfflineIndicator'
import { Breadcrumbs } from '@/components/dashboard/breadcrumbs'
import {
  LayoutDashboard,
  Calculator,
  Radar,
  Package,
  History,
  TrendingUp,
} from 'lucide-react'

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Calculadora', href: '/calculator', icon: Calculator },
  { name: 'Oportunidades', href: '/opportunities', icon: Radar },
  { name: 'Inventario', href: '/inventory', icon: Package },
  { name: 'Historial', href: '/historial', icon: History },
  { name: 'Mercado', href: '/market', icon: TrendingUp },
]

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [sidebarOpen, setSidebarOpen] = React.useState(false)

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <div className="min-h-screen bg-[var(--background)] flex">
        {/* Offline indicator */}
        <OfflineIndicator />
        
        {/* Mobile sidebar overlay */}
        <Sidebar navigation={navigation} pathname={pathname} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <div className="flex flex-1 flex-col lg:pl-64 pb-16 md:pb-0">
          <Header onMenuClick={() => setSidebarOpen(true)} />
          
          {/* Breadcrumbs */}
          <Breadcrumbs />
          
          {/* Main content */}
          <main className="flex-1 p-4 md:p-6 lg:p-8 overflow-auto">
            {children}
          </main>
          
          {/* Mobile bottom navigation */}
          <BottomNavigation />
          
          {/* Floating action button */}
          <FloatingActionButton />
          
          {/* PWA Install prompt */}
          <PWAInstallPrompt />
        </div>
      </div>
    </ThemeProvider>
  )
}