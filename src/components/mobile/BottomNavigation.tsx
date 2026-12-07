'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Home, Radar, Package, History, Calculator } from 'lucide-react'

const navigation = [
  { name: 'Inicio', href: '/dashboard', icon: Home, label: 'Inicio' },
  { name: 'Radar', href: '/opportunities', icon: Radar, label: 'Oportunidades' },
  { name: 'Inventario', href: '/inventory', icon: Package, label: 'Inventario' },
  { name: 'Historial', href: '/historial', icon: History, label: 'Historial' },
]

export function BottomNavigation() {
  const pathname = usePathname()

  return (
    <nav 
      className="fixed bottom-0 left-0 right-0 z-50 md:hidden bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 border-t"
      aria-label="Navegación principal móvil"
    >
      <div className="grid grid-cols-4">
        {navigation.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + '/')
          const Icon = item.icon
          return (
            <Button
              key={item.name}
              variant={isActive ? 'default' : 'ghost'}
              className={cn(
                'flex flex-col items-center gap-1 px-2 py-2.5 text-xs',
                isActive ? 'text-primary' : 'text-muted-foreground'
              )}
              asChild
              aria-current={isActive ? 'page' : undefined}
            >
              <a href={item.href} className="flex flex-col items-center gap-1 w-full">
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{item.label}</span>
              </a>
            </Button>
          )
        })}
      </div>
    </nav>
  )
}