'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { Menu, X, Sun, Moon, Settings, Bell, Search, User, LogOut, ChevronDown } from 'lucide-react'
import { useTheme } from 'next-themes'
import { cn } from '@/lib/utils'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

interface HeaderProps {
  onMenuClick: () => void
  user?: { name: string; email: string; avatar?: string }
}

export function Header({ onMenuClick, user }: HeaderProps) {
  const { theme, setTheme, resolvedTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)
  const [searchOpen, setSearchOpen] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState('')

  // Use a callback ref pattern to avoid setState in effect warning
  const mountedRef = React.useRef(false)
  if (!mountedRef.current) {
    mountedRef.current = true
    setMounted(true)
  }

  const currentTheme = mounted ? theme : resolvedTheme

  if (!mounted) {
    return <header className="h-16 border-b bg-[var(--card)]/95 backdrop-blur supports-[backdrop-filter]:bg-[var(--card)]/60 sticky top-0 z-30" />
  }

  return (
    <header className="sticky top-0 z-30 h-16 border-b bg-[var(--card)]/95 backdrop-blur supports-[backdrop-filter]:bg-[var(--card)]/60">
      <div className="flex h-full items-center justify-between px-4 md:px-6 lg:px-8 gap-4">
        {/* Left side - Mobile menu + Search */}
        <div className="flex items-center gap-3 flex-1 min-w-0">
          {/* Mobile menu button */}
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={onMenuClick}
            aria-label="Abrir menú"
          >
            <Menu className="h-5 w-5" />
          </Button>

          {/* Global Search - Desktop */}
          <div className="hidden md:block relative flex-1 max-w-xl">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--muted-foreground)]" />
              <input
                type="search"
                placeholder="Buscar productos, oportunidades, historial..."
                className={cn(
                  'w-full h-9 pl-10 pr-10 rounded-lg bg-[var(--muted)] border-none',
                  'text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]',
                  'focus:outline-none focus:ring-2 focus:ring-[var(--ring)] focus:bg-[var(--card)]',
                  'transition-all duration-200',
                  'text-sm font-medium'
                )}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => setTimeout(() => setSearchOpen(false), 200)}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchOpen && searchQuery && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpiar búsqueda"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Right side - Actions */}
        <div className="flex items-center gap-2">
          {/* Notifications */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative h-10 w-10 rounded-lg hover:bg-[var(--secondary)] transition-colors"
                aria-label="Notificaciones"
              >
                <Bell className="h-5 w-5" />
                <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-[var(--primary)]" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuLabel className="font-medium">Notificaciones</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-[var(--muted-foreground)] text-center py-4">
                No hay notificaciones nuevas
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Theme Toggle */}
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 rounded-lg hover:bg-[var(--secondary)] transition-colors"
            onClick={() => setTheme(currentTheme === 'dark' ? 'light' : 'dark')}
            aria-label={currentTheme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          >
            <Sun className="h-5 w-5 rotate-0 scale-100 transition-all duration-200 dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all duration-200 dark:rotate-0 dark:scale-100" />
          </Button>

          {/* User Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className={cn(
                  'flex items-center gap-2 rounded-lg h-10 px-3',
                  'hover:bg-[var(--secondary)] transition-colors',
                  'text-[var(--foreground)]'
                )}
              >
                <div className="relative h-8 w-8 shrink-0">
                  <div className="rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] flex items-center justify-center h-full w-full font-medium text-sm">
                    {user?.name?.charAt(0).toUpperCase() || 'U'}
                  </div>
                  <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-[var(--success)] border-2 border-[var(--card)]" />
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-sm font-medium truncate max-w-[160px]">{user?.name || 'Usuario'}</p>
                  <p className="text-xs text-[var(--muted-foreground)] truncate max-w-[160px]">{user?.email || 'demo@consoleflip.com'}</p>
                </div>
                <ChevronDown className="h-4 w-4 text-[var(--muted-foreground)] ml-1" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-medium">Cuenta</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => window.location.href = '/settings'}>
                <Settings className="h-4 w-4 mr-2" />
                Configuración
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-[var(--destructive)] focus:text-[var(--destructive)]" onClick={() => {}}>
                <LogOut className="h-4 w-4 mr-2" />
                Cerrar sesión
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}