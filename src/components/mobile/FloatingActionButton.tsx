'use client'

import * as React from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Plus, Calculator, Package, Scan, ExternalLink } from 'lucide-react'

interface FloatingActionButtonProps {
  className?: string
}

export function FloatingActionButton({ className }: FloatingActionButtonProps) {
  const [open, setOpen] = React.useState(false)
  const [action, setAction] = React.useState<'purchase' | 'calculator' | 'opportunity' | null>(null)

  const actions = [
    {
      id: 'purchase',
      label: 'Registrar compra',
      description: 'Añadir una operación al historial',
      icon: Package,
      href: '/historial?new=true',
      color: 'bg-blue-500 hover:bg-blue-600',
    },
    {
      id: 'calculator',
      label: 'Calculadora',
      description: 'Analizar rentabilidad antes de comprar',
      icon: Calculator,
      href: '/calculator',
      color: 'bg-green-500 hover:bg-green-600',
    },
    {
      id: 'opportunity',
      label: 'Nueva oportunidad',
      description: 'Guardar un anuncio para analizar',
      icon: Scan,
      href: '/opportunities?new=true',
      color: 'bg-purple-500 hover:bg-purple-600',
    },
  ]

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={cn(
          'fixed bottom-20 right-4 md:bottom-6 md:right-6 z-50 p-3 rounded-full shadow-xl transition-all duration-200',
          'bg-primary text-primary-foreground',
          'hover:scale-105 active:scale-95',
          'md:hidden lg:flex',
          className
        )}
        aria-label="Acciones rápidas"
      >
        <Plus className="h-6 w-6" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Acciones rápidas</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            {actions.map((actionItem) => {
              const Icon = actionItem.icon
              return (
                <Button
                  key={actionItem.id}
                  variant="outline"
                  className={cn(
                    'w-full justify-start gap-4 p-4',
                    'hover:bg-accent transition-colors'
                  )}
                  onClick={() => {
                    setOpen(false)
                    window.location.href = actionItem.href
                  }}
                >
                  <div className={cn('p-2 rounded-lg', actionItem.color)}>
                    <Icon className="h-5 w-5 text-white" />
                  </div>
                  <div className="flex-1 text-left">
                    <p className="font-medium">{actionItem.label}</p>
                    <p className="text-sm text-muted-foreground">{actionItem.description}</p>
                  </div>
                  <ExternalLink className="h-5 w-5 text-muted-foreground" />
                </Button>
              )
            })}
          </div>
          <DialogFooter className="border-t pt-4">
            <Button variant="outline" className="w-full" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}