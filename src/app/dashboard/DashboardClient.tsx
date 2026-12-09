'use client'

import * as React from 'react'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { 
  Plus, TrendingUp, TrendingDown, Package, DollarSign, Target, Percent, Loader2, 
  ArrowUpRight, ArrowDownRight, Calendar, Users, Package as PackageIcon, 
  ShoppingBag, BarChart3, ChevronRight, AlertCircle, Clock, Radar, Calculator 
} from 'lucide-react'
import { formatCurrency, formatPercent } from '@/lib/calculations'
import { cn } from '@/lib/utils'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

interface DashboardMetrics {
  totalProfit: number
  investedCapital: number
  inventoryValue: number
  productsForSale: number
  productsSold: number
  avgProfitPerOp: number
  profitability: number
  savedOpportunities: number
  monthlyData: Array<{ month: string; profit: number; invested: number }>
  recentOpportunities: Array<{
    id: string
    name: string
    model: string
    variant: string | null
    platform: string
    listedPrice: number
    estimatedMarketPrice: number | null
    condition: string
    potentialProfit: number | null
    potentialMargin: number | null
    rating: string
    detectionDate: string
  }>
}

interface DashboardData {
  historical: {
    totalProfit: number
    totalInvested: number
    totalSales: number
    totalFees: number
    productsSold: number
    avgProfitPerOp: number
    profitability: number
  }
  currentStock: {
    inventoryValue: number
    investedInStock: number
    productsForSale: number
    productsInInventory: number
    confirmedProfit: number
    estimatedProfit: number
    unknownProfitCount: number
  }
  pendingReconciliation: {
    count: number
    totalCost: number
  }
  savedOpportunities: number
  monthlyData: Array<{ month: string; profit: number; invested: number; sales: number }>
  recentProducts: Array<{
    id: string
    name: string
    model: string
    status: string
    profit: number | null
    saleDate: string | null
    purchaseDate: string
    isHistorical: boolean
    costKnown: boolean
  }>
  recentOpportunities: Array<{
    id: string
    name: string
    model: string
    variant: string | null
    platform: string
    listedPrice: number
    estimatedMarketPrice: number | null
    condition: string
    potentialProfit: number | null
    potentialMargin: number | null
    rating: string
    detectionDate: string
  }>
}

interface DashboardClientProps {
  initialData: DashboardData
}

interface MetricCardProps {
  title: string
  value: string | number
  change?: { value: number; label: string }
  icon: React.ComponentType<{ className?: string }>
  iconColor: string
  badgeVariant?: 'default' | 'success' | 'warning' | 'destructive'
  trend?: 'up' | 'down' | 'neutral'
  description?: string
}

function MetricCard({ 
  title, 
  value, 
  change, 
  icon: Icon, 
  iconColor, 
  badgeVariant,
  trend = 'neutral',
  description,
}: MetricCardProps) {
  return (
    <Card className="group relative overflow-hidden transition-all duration-300 hover:shadow-md">
      <div className="absolute inset-0 bg-gradient-to-br from-[var(--primary)]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 relative z-10">
        <CardTitle className="text-sm font-medium text-[var(--muted-foreground)]">{title}</CardTitle>
        <div className={cn(
          'p-2 rounded-lg transition-colors',
          iconColor === 'text-green-500' && 'bg-[var(--success-muted)]',
          iconColor === 'text-blue-500' && 'bg-[var(--primary-muted)]',
          iconColor === 'text-purple-500' && 'bg-[var(--chart-2)]/15',
          iconColor === 'text-orange-500' && 'bg-[var(--warning-muted)]',
          iconColor === 'text-pink-500' && 'bg-[var(--destructive-muted)]',
          iconColor === 'text-amber-500' && 'bg-[var(--warning-muted)]',
        )}>
          <Icon className={cn("h-5 w-5", iconColor)} />
        </div>
      </CardHeader>
      <CardContent className="relative z-10">
        <div className="text-3xl font-bold tracking-tight">{value}</div>
        {description && <p className="text-xs text-[var(--muted-foreground)] mt-1">{description}</p>}
        {change && (
          <div className="flex items-center gap-1.5 mt-2">
            <Badge 
              variant={change.value >= 0 ? 'success' : 'destructive'} 
              className="text-xs px-2 py-0.5 gap-1"
            >
              {change.value >= 0 ? (
                <>
                  <TrendingUp className="h-3 w-3" /> {change.value.toFixed(1)}%
                </>
              ) : (
                <>
                  <TrendingDown className="h-3 w-3" /> {Math.abs(change.value).toFixed(1)}%
                </>
              )}
            </Badge>
            <span className="text-xs text-[var(--muted-foreground)]">{change.label}</span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function MetricCardSkeleton() {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-9 w-9 rounded-lg" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-4 w-1/2 mt-2" />
      </CardContent>
    </Card>
  )
}

function ProfitChart({ data }: { data: Array<{ month: string; profit: number; invested: number }> }) {
  if (data.length === 0 || data.every(d => d.profit === 0 && d.invested === 0)) {
    return (
      <Card className="h-full">
        <CardHeader>
          <CardTitle>Evolución Mensual</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64 flex items-center justify-center">
            <div className="text-center text-[var(--muted-foreground)]">
              <BarChart3 className="h-10 w-10 mx-auto mb-3 text-[var(--muted-foreground)]/30" />
              <p className="font-medium">No hay datos para mostrar</p>
              <p className="text-sm mt-1">Añade compras y ventas para ver la evolución</p>
              <Link href="/calculator" className="inline-flex items-center gap-2 mt-4 text-sm font-medium text-[var(--primary)] hover:underline">
                <Plus className="h-4 w-4" />
                Crear primera operación
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Evolución Mensual</CardTitle>
        <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-[var(--chart-1)]" />
            Beneficio
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-[var(--chart-2)]" />
            Invertido
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis 
                type="number" 
                tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                tickFormatter={(v) => `€${v >= 1000 ? (v/1000).toFixed(1) + 'k' : v}`}
              />
              <YAxis 
                dataKey="month" 
                type="category" 
                tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                width={60}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: 'var(--radius)',
                  boxShadow: 'var(--shadow-lg)',
                }}
                formatter={(value: any, name: any) => [
                  value !== undefined && value !== null ? value.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' }) : '',
                  name === 'profit' ? 'Beneficio' : 'Invertido'
                ]}
                labelFormatter={(month: any) => month ?? ''}
              />
              <Bar 
                dataKey="profit" 
                name="Beneficio" 
                fill="var(--chart-1)" 
                radius={[0, 4, 4, 0]}
                barSize={16}
              />
              <Bar 
                dataKey="invested" 
                name="Invertido" 
                fill="var(--chart-2)" 
                radius={[0, 4, 4, 0]}
                barSize={16}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}

function OpportunitiesTable({ opportunities }: { opportunities: DashboardMetrics['recentOpportunities'] }) {
  const getRatingBadge = (rating: string) => {
    switch (rating) {
      case 'GOOD':
        return <Badge variant="success">Buena oportunidad</Badge>
      case 'QUESTIONABLE':
        return <Badge variant="warning">Oportunidad dudosa</Badge>
      case 'NOT_PROFITABLE':
        return <Badge variant="destructive">No rentable</Badge>
      default:
        return <Badge variant="outline">Desconocido</Badge>
    }
  }

  if (opportunities.length === 0) {
    return (
      <Card className="h-full">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Oportunidades Recientes</CardTitle>
          <Link href="/opportunities">
            <Button size="sm" variant="ghost">
              Ver todas
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <PackageIcon className="h-12 w-12 mx-auto mb-4 text-[var(--muted-foreground)]/30" />
            <p className="font-medium text-[var(--foreground)] mb-2">Todavía no tienes oportunidades guardadas</p>
            <p className="text-sm text-[var(--muted-foreground)] mb-6">Empieza añadiendo tu primer anuncio para analizar</p>
            <Link href="/opportunities?new=true">
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Añadir primera oportunidad
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Oportunidades Recientes</CardTitle>
        <Link href="/opportunities">
          <Button size="sm" variant="ghost">
            Ver todas
          </Button>
        </Link>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full" role="table">
            <thead>
              <tr className="border-b border-[var(--border)]">
                <th className="text-left p-4 font-medium text-[var(--muted-foreground)] text-xs uppercase tracking-wider">Producto</th>
                <th className="text-left p-4 font-medium text-[var(--muted-foreground)] text-xs uppercase tracking-wider hidden sm:table-cell">Plataforma</th>
                <th className="text-right p-4 font-medium text-[var(--muted-foreground)] text-xs uppercase tracking-wider hidden md:table-cell">Precio</th>
                <th className="text-right p-4 font-medium text-[var(--muted-foreground)] text-xs uppercase tracking-wider hidden lg:table-cell">Mercado</th>
                <th className="text-right p-4 font-medium text-[var(--muted-foreground)] text-xs uppercase tracking-wider hidden lg:table-cell">Beneficio</th>
                <th className="text-center p-4 font-medium text-[var(--muted-foreground)] text-xs uppercase tracking-wider">Rating</th>
              </tr>
            </thead>
            <tbody>
              {opportunities.slice(0, 5).map((opp, index) => {
                const evaluation = {
                  potentialProfit: opp.potentialProfit,
                  potentialMargin: opp.potentialMargin,
                  rating: opp.rating,
                }
                return (
                  <tr 
                    key={opp.id} 
                    className={cn(
                      'border-b border-[var(--border)]/50 last:border-0 transition-colors',
                      'hover:bg-[var(--secondary)]/50',
                      'animate-fade-in'
                    )}
                    style={{ animationDelay: `${index * 50}ms` }}
                  >
                    <td className="p-4">
                      <div>
                        <p className="font-medium text-[var(--foreground)] truncate max-w-[200px]">{opp.name}</p>
                        <p className="text-xs text-[var(--muted-foreground)] truncate max-w-[200px]">
                          {opp.model} {opp.variant && `• ${opp.variant}`}
                        </p>
                      </div>
                    </td>
                    <td className="p-4 hidden sm:table-cell">
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-[var(--primary-muted)] text-[var(--primary)]">
                        {opp.platform}
                      </span>
                    </td>
                    <td className="p-4 text-right hidden md:table-cell font-mono text-sm text-[var(--foreground)]">
                      {opp.listedPrice.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })}
                    </td>
                    <td className="p-4 text-right hidden lg:table-cell font-mono text-sm text-[var(--muted-foreground)]">
                      {opp.estimatedMarketPrice 
                        ? opp.estimatedMarketPrice.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' }) 
                        : '—'}
                    </td>
                    <td className="p-4 text-right hidden lg:table-cell font-mono text-sm font-medium text-green-600 dark:text-green-400">
                      {evaluation.potentialProfit !== null 
                        ? evaluation.potentialProfit.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })
                        : '—'}
                    </td>
                    <td className="p-4 text-center">
                      {evaluation.rating === 'GOOD' && <Badge variant="success" className="text-xs">Buena</Badge>}
                      {evaluation.rating === 'QUESTIONABLE' && <Badge variant="warning" className="text-xs">Dudosa</Badge>}
                      {evaluation.rating === 'NOT_PROFITABLE' && <Badge variant="destructive" className="text-xs">No rentable</Badge>}
                      {evaluation.rating === 'UNKNOWN' && <Badge variant="outline" className="text-xs">Desconocido</Badge>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="pt-4 text-center">
          <Link href="/opportunities">
            <Button variant="ghost" size="sm">
              Ver todas las oportunidades
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}

function ActivityFeed({ activities }: { activities: Array<{ type: string; title: string; description: string; time: string; icon: React.ComponentType<{ className?: string }>; color: string }> }) {
  if (!activities || activities.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Actividad Reciente</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-[var(--muted-foreground)]">
            <Clock className="h-10 w-10 mx-auto mb-3 text-[var(--muted-foreground)]/30" />
            <p className="font-medium">No hay actividad reciente</p>
            <p className="text-sm mt-1">Tus operaciones aparecerán aquí</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Actividad Reciente</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="space-y-0">
          {activities.map((activity, index) => (
            <div 
              key={index} 
              className={cn(
                'flex items-start gap-4 p-4 border-b border-[var(--border)]/50 last:border-0 transition-colors',
                'hover:bg-[var(--secondary)]/50',
                'animate-slide-in-from-left'
              )}
              style={{ animationDelay: `${index * 50}ms` }}
            >
              <div className={cn(
                'relative flex-shrink-0 flex h-10 w-10 items-center justify-center rounded-lg',
                activity.color
              )}>
                <activity.icon className="h-5 w-5 text-[var(--foreground)]" aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-[var(--foreground)]">{activity.title}</p>
                <p className="text-sm text-[var(--muted-foreground)] mt-0.5">{activity.description}</p>
              </div>
              <time className="text-xs text-[var(--muted-foreground)] whitespace-nowrap mt-1">
                {activity.time}
              </time>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function QuickActions() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Acciones Rápidas</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-3">
          <Link href="/calculator">
            <Button variant="outline" className="h-20 flex-col gap-2 justify-center w-full">
              <Calculator className="h-6 w-6" />
              <span className="font-medium">Calculadora</span>
              <span className="text-xs text-[var(--muted-foreground)]">Analizar rentabilidad</span>
            </Button>
          </Link>
          <Link href="/opportunities?new=true">
            <Button variant="outline" className="h-20 flex-col gap-2 justify-center w-full">
              <Plus className="h-6 w-6" />
              <span className="font-medium">Nueva Oportunidad</span>
              <span className="text-xs text-[var(--muted-foreground)]">Guardar anuncio</span>
            </Button>
          </Link>
          <Link href="/historial?new=true">
            <Button variant="outline" className="h-20 flex-col gap-2 justify-center w-full">
              <ShoppingBag className="h-6 w-6" />
              <span className="font-medium">Registrar Compra</span>
              <span className="text-xs text-[var(--muted-foreground)]">Añadir al historial</span>
            </Button>
          </Link>
          <Link href="/inventory?new=true">
            <Button variant="outline" className="h-20 flex-col gap-2 justify-center w-full">
              <PackageIcon className="h-6 w-6" />
              <span className="font-medium">Nuevo Producto</span>
              <span className="text-xs text-[var(--muted-foreground)]">Añadir a inventario</span>
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}

export default function DashboardClient({ initialData }: DashboardClientProps) {
  const [metrics, setMetrics] = useState<DashboardData | null>(initialData)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Initial data is already provided from server, no need to fetch again
  // But we can add a refresh button if needed

  if (loading && !initialData) {
    return (
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
            <p className="text-[var(--muted-foreground)]">Resumen de tu actividad de compraventa</p>
          </div>
          <Link href="/calculator">
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Nueva operación
            </Button>
          </Link>
        </div>

        {/* Skeleton Metrics */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <MetricCardSkeleton key={i} />)}
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <MetricCardSkeleton key={i + 4} />)}
        </div>

        {/* Skeleton Charts */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="h-[380px]"><CardContent className="h-full"><Skeleton className="h-full" /></CardContent></Card>
          <Card className="h-[380px]"><CardContent className="h-full"><Skeleton className="h-full" /></CardContent></Card>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
            <p className="text-[var(--muted-foreground)]">Resumen de tu actividad de compraventa</p>
          </div>
        </div>
        <Card className="border-[var(--destructive)]/50">
          <CardContent className="pt-6 text-center py-8">
            <AlertCircle className="h-12 w-12 mx-auto mb-4 text-[var(--destructive)]" />
            <p className="text-[var(--destructive)] font-medium mb-2">Error al cargar el dashboard</p>
            <p className="text-sm text-[var(--muted-foreground)] mb-4">{error}</p>
            <Button onClick={() => window.location.reload()}>Reintentar</Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const m = metrics!

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-[var(--muted-foreground)]">Resumen de tu actividad de compraventa</p>
        </div>
        <div className="flex gap-2">
          <Link href="/calculator">
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Nueva operación
            </Button>
          </Link>
          <Link href="/opportunities?new=true">
            <Button variant="outline">
              <Plus className="h-4 w-4 mr-2" />
              Oportunidad
            </Button>
          </Link>
        </div>
      </div>

      {/* Metrics Grid - First Row */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Beneficio Neto Total"
          value={m.historical.totalProfit.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })}
          icon={DollarSign}
          iconColor="text-green-500"
          description="Beneficio acumulado de ventas completadas"
          change={{ value: 0, label: 'vs mes anterior' }}
          trend="up"
        />
        <MetricCard
          title="Capital Invertido"
          value={m.historical.totalInvested.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })}
          icon={Package}
          iconColor="text-blue-500"
          description="Coste total de productos en stock y vendidos"
          change={{ value: 0, label: 'vs mes anterior' }}
        />
        <MetricCard
          title="Valor Inventario"
          value={m.currentStock.inventoryValue.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })}
          icon={Target}
          iconColor="text-purple-500"
          description="Precio de venta estimado de productos en stock"
          change={{ value: 0, label: 'vs mes anterior' }}
        />
        <MetricCard
          title="Productos en Venta"
          value={m.currentStock.productsForSale}
          icon={TrendingUp}
          iconColor="text-orange-500"
          description="Actualmente publicados y pendientes de venta"
          change={{ value: 0, label: 'vs mes anterior' }}
        />
      </div>

      {/* Metrics Grid - Second Row */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Productos Vendidos"
          value={m.historical.productsSold}
          icon={ShoppingBag}
          iconColor="text-emerald-500"
          description="Operaciones completadas con éxito"
          change={{ value: 0, label: 'vs mes anterior' }}
        />
        <MetricCard
          title="Beneficio Medio/Op"
          value={m.historical.avgProfitPerOp.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })}
          icon={DollarSign}
          iconColor="text-cyan-500"
          description="Rentabilidad promedio por operación cerrada"
          change={{ value: 0, label: 'vs mes anterior' }}
        />
        <MetricCard
          title="Rentabilidad"
          value={`${m.historical.profitability.toFixed(1)}%`}
          icon={Percent}
          iconColor="text-pink-500"
          description="Beneficio total / Capital invertido × 100"
          change={{ value: 0, label: 'vs mes anterior' }}
        />
        <MetricCard
          title="Oportunidades Guardadas"
          value={m.savedOpportunities}
          icon={Radar}
          iconColor="text-amber-500"
          description="Anuncios pendientes de analizar o contactar"
          change={{ value: 0, label: 'vs mes anterior' }}
        />
      </div>

      {/* Charts & Quick Actions */}
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-4">
          <ProfitChart data={m.monthlyData} />
          
          {/* Activity Feed - placeholder since we don't have real activity data yet */}
          <ActivityFeed activities={[]} />
        </div>
        
        <div className="space-y-4">
          <QuickActions />
          <OpportunitiesTable opportunities={m.recentOpportunities} />
        </div>
      </div>
    </div>
  )
}