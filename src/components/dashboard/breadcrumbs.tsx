'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { ChevronRight, Home, Gamepad2 } from 'lucide-react'

const routeLabels: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/calculator': 'Calculadora',
  '/opportunities': 'Oportunidades',
  '/inventory': 'Inventario',
  '/historial': 'Historial',
  '/market': 'Mercado',
  '/settings': 'Configuración',
}

const routeIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  '/dashboard': Home,
  '/calculator': Gamepad2,
  '/opportunities': Gamepad2,
  '/inventory': Gamepad2,
  '/historial': Gamepad2,
  '/market': Gamepad2,
  '/settings': Gamepad2,
}

export function Breadcrumbs() {
  const pathname = usePathname()
  
  if (!pathname || pathname === '/') return null

  const segments = pathname.split('/').filter(Boolean)
  const breadcrumbs = segments.map((segment, index) => {
    const href = '/' + segments.slice(0, index + 1).join('/')
    const isLast = index === segments.length - 1
    const label = routeLabels[href] || segment.charAt(0).toUpperCase() + segment.slice(1)
    const Icon = routeIcons[href]
    
    return { href, label, isLast, Icon }
  })

  // Check if we're in a detail page (has dynamic segments like /opportunities/123)
  const hasDetailSegment = segments.length > 1 && segments[1] !== ''

  return (
    <nav className="hidden md:flex items-center gap-1 px-4 py-2 text-sm" aria-label="Breadcrumb">
      <Link
        href="/dashboard"
        className={cn(
          'flex items-center gap-1.5 text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors',
          'rounded-md px-2 py-1.5'
        )}
        aria-label="Dashboard"
      >
        <Home className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">Dashboard</span>
      </Link>
      
      {breadcrumbs.map((crumb, index) => (
        <span key={crumb.href} className="flex items-center gap-1.5">
          <ChevronRight className="h-3.5 w-3.5 text-[var(--muted-foreground)] flex-shrink-0" aria-hidden="true" />
          {crumb.isLast ? (
            <span className="font-medium text-[var(--foreground)] truncate max-w-[200px]">
              {crumb.label}
            </span>
          ) : (
            <Link
              href={crumb.href}
              className={cn(
                'flex items-center gap-1.5 text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors',
                'rounded-md px-2 py-1.5'
              )}
            >
              {crumb.Icon && <crumb.Icon className="h-3.5 w-3.5" aria-hidden="true" />}
              <span className="hidden sm:inline">{crumb.label}</span>
            </Link>
          )}
        </span>
      ))}
    </nav>
  )
}