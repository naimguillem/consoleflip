'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  LayoutDashboard,
  Calculator,
  Radar,
  Package,
  History,
  TrendingUp,
  X,
  ChevronRight,
  Gamepad2,
} from 'lucide-react'

interface NavigationItem {
  name: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  badge?: number
}

interface SidebarProps {
  navigation: NavigationItem[]
  pathname: string
  open: boolean
  onClose: () => void
}

const navigation: NavigationItem[] = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Calculadora', href: '/calculator', icon: Calculator },
  { name: 'Oportunidades', href: '/opportunities', icon: Radar },
  { name: 'Inventario', href: '/inventory', icon: Package },
  { name: 'Historial', href: '/historial', icon: History },
  { name: 'Mercado', href: '/market', icon: TrendingUp },
]

export function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname()

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 flex flex-col transition-transform duration-300 ease-out lg:translate-x-0',
          'bg-[var(--sidebar-bg)] border-r border-[var(--sidebar-border)]',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
        aria-label="Navegación principal"
        role="navigation"
      >
        <div className="flex h-full flex-col">
          {/* Logo & Brand */}
          <div className="flex h-16 shrink-0 items-center justify-between px-4 border-b border-[var(--sidebar-border)]">
            <Link
              href="/dashboard"
              className="flex items-center gap-2.5 font-bold text-lg text-[var(--sidebar-fg)] transition-colors hover:opacity-80"
              aria-label="ConsoleFlip - Inicio"
            >
              <span className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)]">
                <Gamepad2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="truncate">ConsoleFlip</span>
            </Link>
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden text-[var(--sidebar-muted)] hover:text-[var(--sidebar-fg)] hover:bg-[var(--sidebar-hover)]"
              onClick={onClose}
              aria-label="Cerrar menú"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto space-y-1 px-3 py-4" aria-label="Menú principal">
            {navigation.map((item) => {
              const Icon = item.icon
              const isActive = pathname === item.href || pathname.startsWith(item.href + '/')
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    'relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                    'text-[var(--sidebar-muted)] hover:text-[var(--sidebar-fg)] hover:bg-[var(--sidebar-hover)]',
                    isActive && 'text-[var(--sidebar-active-fg)] bg-[var(--sidebar-active)] shadow-sm'
                  )}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <Icon className={cn('h-5 w-5 shrink-0 transition-colors', isActive && 'text-[var(--sidebar-active-fg)]')} aria-hidden="true" />
                  <span className="truncate">{item.name}</span>
                  {item.badge && item.badge > 0 && (
                    <span className={cn(
                      'ml-auto px-2 py-0.5 text-xs font-semibold rounded-full transition-colors',
                      isActive
                        ? 'bg-[var(--sidebar-active-fg)] text-[var(--sidebar-active)]'
                        : 'bg-[var(--primary-muted)] text-[var(--primary)]'
                    )}>
                      {item.badge}
                    </span>
                  )}
                  {!isActive && (
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 w-0.5 h-6 bg-[var(--primary)] rounded-r-full opacity-0 transition-all duration-200 group-hover:opacity-100" />
                  )}
                </Link>
              )
            })}
          </nav>

          {/* Footer */}
          <div className="shrink-0 p-4 border-t border-[var(--sidebar-border)]">
            <div className="flex items-center justify-between text-xs text-[var(--sidebar-muted)]">
              <span>ConsoleFlip</span>
              <span className="font-mono">v1.0</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}