'use client'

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
import { Button } from '@/components/ui/button'
import {
  LayoutDashboard,
  Calculator,
  Radar,
  Package,
  History,
  TrendingUp,
  Settings,
  Search,
  ChevronLeft,
  Menu,
  Sun,
  Moon,
  ChevronDown,
  Bell,
  User,
  LogOut,
} from 'lucide-react'

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Calculadora', href: '/calculator', icon: Calculator },
  { name: 'Oportunidades', href: '/opportunities', icon: Radar },
  { name: 'Inventario', href: '/inventory', icon: Package },
  { name: 'Historial', href: '/historial', icon: History },
  { name: 'Mercado', href: '/market', icon: TrendingUp },
  { name: 'Configuración', href: '/settings', icon: Settings },
]

interface AppLayoutProps {
  children: React.ReactNode
  showBreadcrumbs?: boolean
}

export function AppLayout({ children, showBreadcrumbs = true }: AppLayoutProps) {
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
          <header className="sticky top-0 z-30 h-16 border-b bg-[var(--card)]/95 backdrop-blur supports-[backdrop-filter]:bg-[var(--card)]/60">
            <div className="flex h-full items-center justify-between px-4 md:px-6 lg:px-8 gap-4">
              {/* Left side - Mobile menu + Search */}
              <div className="flex items-center gap-3 flex-1 min-w-0">
                {/* Mobile menu button */}
                <Button
                  variant="ghost"
                  size="icon"
                  className="lg:hidden"
                  onClick={() => setSidebarOpen(true)}
                  aria-label="Abrir menú"
                >
                  <Menu className="h-5 w-5" />
                </Button>

                {/* Global Search - Desktop */}
                <div className="hidden md:block relative flex-1 max-w-xl">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input
                      type="search"
                      placeholder="Buscar productos, oportunidades, historial..."
                      className="w-full h-9 pl-10 pr-10 rounded-lg bg-muted border-none text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:bg-card transition-all duration-200 text-sm font-medium"
                    />
                  </div>
                </div>
              </div>

              {/* Right side - Actions */}
              <div className="flex items-center gap-2">
                {/* Theme Toggle */}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-10 w-10 rounded-lg hover:bg-secondary transition-colors"
                  onClick={() => {
                    const currentTheme = document.documentElement.classList.contains('dark') ? 'dark' : 'light'
                    document.documentElement.classList.toggle('dark')
                    localStorage.setItem('theme', document.documentElement.classList.contains('dark') ? 'dark' : 'light')
                  }}
                  aria-label="Cambiar tema"
                >
                  <Sun className="h-5 w-5 rotate-0 scale-100 transition-all duration-200 dark:-rotate-90 dark:scale-0" />
                  <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all duration-200 dark:rotate-0 dark:scale-100" />
                </Button>

                {/* User Menu */}
                <div className="relative flex-shrink-0">
                  <Button
                    variant="ghost"
                    className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-secondary transition-colors text-foreground h-10"
                    aria-label="Menú de usuario"
                  >
                    <div className="relative h-8 w-8 shrink-0">
                      <div className="rounded-full bg-primary text-primary-foreground flex items-center justify-center h-full w-full font-medium text-sm">
                        U
                      </div>
                      <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-success border-2 border-card" />
                    </div>
                    <div className="hidden sm:block text-left">
                      <p className="text-sm font-medium truncate max-w-[160px]">Usuario</p>
                      <p className="text-xs text-muted-foreground truncate max-w-[160px]">demo@consoleflip.com</p>
                    </div>
                    <ChevronDown className="h-4 w-4 text-muted-foreground ml-1" />
                  </Button>
                </div>
              </div>
            </div>
          </header>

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

interface AppLayoutProps {
  children: React.ReactNode
  showBreadcrumbs?: boolean
}