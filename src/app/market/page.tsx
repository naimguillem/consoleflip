'use client'

import * as React from 'react'
import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatCurrency, calculateMarketStats } from '@/lib/calculations'
import { cn } from '@/lib/utils'
import {
  Plus,
  Search,
  Filter,
  X,
  Edit,
  Trash2,
  TrendingUp,
  TrendingDown,
  Minus,
} from 'lucide-react'

const CONDITIONS = [
  { value: 'NEW', label: 'Nuevo' },
  { value: 'LIKE_NEW', label: 'Como nuevo' },
  { value: 'GOOD', label: 'Bueno' },
  { value: 'FAIR', label: 'Regular' },
  { value: 'POOR', label: 'Malo' },
  { value: 'FOR_PARTS', label: 'Para piezas' },
]

const PLATFORMS = [
  { value: 'VINTED', label: 'Vinted' },
  { value: 'WALLAPOP', label: 'Wallapop' },
  { value: 'EBAY', label: 'eBay' },
  { value: 'FACEBOOK_MARKETPLACE', label: 'Facebook Marketplace' },
  { value: 'CASH_CONVERTERS', label: 'Cash Converters' },
  { value: 'GAME', label: 'Game' },
  { value: 'CEC', label: 'CEC' },
  { value: 'OTHER', label: 'Otro' },
]

// Demo market prices
const demoMarketPrices = [
  {
    id: '1',
    model: 'Switch',
    variant: 'OLED',
    capacity: '64GB',
    edition: 'Blanca',
    condition: 'GOOD' as const,
    platform: 'VINTED' as const,
    listedPrice: 270,
    soldPrice: 260,
    sourceUrl: 'https://vinted.es/items/111',
    isSold: true,
    date: '2025-12-15',
    notes: 'Vendido en 2 días',
  },
  {
    id: '2',
    model: 'Switch',
    variant: 'OLED',
    capacity: '64GB',
    edition: 'Blanca',
    condition: 'LIKE_NEW' as const,
    platform: 'WALLAPOP' as const,
    listedPrice: 290,
    soldPrice: 285,
    sourceUrl: 'https://wallapop.es/item/222',
    isSold: true,
    date: '2025-12-10',
    notes: '',
  },
  {
    id: '3',
    model: 'Switch',
    variant: 'OLED',
    capacity: '64GB',
    edition: 'Blanca',
    condition: 'GOOD' as const,
    platform: 'EBAY' as const,
    listedPrice: 310,
    soldPrice: null,
    sourceUrl: 'https://ebay.es/itm/333',
    isSold: false,
    date: '2025-12-20',
    notes: 'Anuncio activo',
  },
  {
    id: '4',
    model: 'Switch',
    variant: 'OLED',
    capacity: '64GB',
    edition: 'Blanca',
    condition: 'FAIR' as const,
    platform: 'VINTED' as const,
    listedPrice: 220,
    soldPrice: 210,
    sourceUrl: 'https://vinted.es/items/444',
    isSold: true,
    date: '2025-11-28',
    notes: 'Con arañazos en pantalla',
  },
  {
    id: '5',
    model: 'PS5',
    variant: 'Digital',
    capacity: '825GB',
    edition: '',
    condition: 'LIKE_NEW' as const,
    platform: 'WALLAPOP' as const,
    listedPrice: 420,
    soldPrice: 410,
    sourceUrl: 'https://wallapop.es/item/555',
    isSold: true,
    date: '2025-12-18',
    notes: 'Con mando extra',
  },
  {
    id: '6',
    model: 'PS5',
    variant: 'Digital',
    capacity: '825GB',
    edition: '',
    condition: 'GOOD' as const,
    platform: 'VINTED' as const,
    listedPrice: 380,
    soldPrice: 370,
    sourceUrl: 'https://vinted.es/items/666',
    isSold: true,
    date: '2025-12-05',
    notes: '',
  },
  {
    id: '7',
    model: 'GBA',
    variant: 'SP',
    edition: 'AGS-101',
    capacity: '',
    condition: 'GOOD' as const,
    platform: 'EBAY' as const,
    listedPrice: 130,
    soldPrice: 125,
    sourceUrl: 'https://ebay.es/itm/777',
    isSold: true,
    date: '2025-11-20',
    notes: 'Carcasa nueva',
  },
  {
    id: '8',
    model: 'GBA',
    variant: 'SP',
    edition: 'AGS-101',
    capacity: '',
    condition: 'FAIR' as const,
    platform: 'WALLAPOP' as const,
    listedPrice: 90,
    soldPrice: 85,
    sourceUrl: 'https://wallapop.es/item/888',
    isSold: true,
    date: '2025-11-15',
    notes: 'Pantalla con arañazos',
  },
]

type MarketPrice = typeof demoMarketPrices[0]

function getConditionLabel(condition: string) {
  return CONDITIONS.find(c => c.value === condition)?.label || condition
}

function getPlatformLabel(platform: string) {
  return PLATFORMS.find(p => p.value === platform)?.label || platform
}

function getUniqueModels(prices: MarketPrice[]) {
  const models = new Map<string, MarketPrice[]>()

  prices.forEach((price) => {
    const key = `${price.model}|${price.variant || ''}|${price.capacity || ''}|${price.edition || ''}`
    if (!models.has(key)) {
      models.set(key, [])
    }
    models.get(key)!.push(price)
  })

  return Array.from(models.entries()).map(([key, prices]) => {
    const first = prices[0]
    return {
      key,
      model: first.model,
      variant: first.variant,
      capacity: first.capacity,
      edition: first.edition,
      count: prices.length,
      prices,
    }
  })
}

export default function MarketPage() {
  const [search, setSearch] = useState('')
  const [filterModel, setFilterModel] = useState('')
  const [filterCondition, setFilterCondition] = useState('')
  const [filterPlatform, setFilterPlatform] = useState('')
  const [showOnlySold, setShowOnlySold] = useState(false)
  const [selectedModelKey, setSelectedModelKey] = useState<string>('')

  const models = getUniqueModels(demoMarketPrices)

  const filteredPrices = demoMarketPrices.filter((price) => {
    if (search) {
      const searchLower = search.toLowerCase()
      if (!price.model.toLowerCase().includes(searchLower) &&
          !price.variant?.toLowerCase().includes(searchLower) &&
          !price.edition?.toLowerCase().includes(searchLower)) {
        return false
      }
    }
    if (filterModel && `${price.model}|${price.variant || ''}|${price.capacity || ''}|${price.edition || ''}` !== filterModel) {
      return false
    }
    if (filterCondition && price.condition !== filterCondition) return false
    if (filterPlatform && price.platform !== filterPlatform) return false
    if (showOnlySold && !price.isSold) return false
    return true
  })

  const selectedModel = models.find(m => m.key === selectedModelKey) || models[0]
  const stats = selectedModel ? calculateMarketStats(selectedModel.prices.map(p => ({
    listed: p.listedPrice,
    sold: p.soldPrice || undefined,
  }))) : null

  if (!selectedModel) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Comparador de Precios de Mercado</h1>
            <p className="text-muted-foreground">Analiza precios reales de venta para estimar el valor de mercado</p>
          </div>
        </div>
        <Card>
          <CardContent className="pt-6 text-center py-12">
            <p className="text-muted-foreground">No hay datos de mercado registrados</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Comparador de Precios de Mercado</h1>
          <p className="text-muted-foreground">Analiza precios reales de venta para estimar el valor de mercado</p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Añadir Precio
        </Button>
      </div>

      {/* Model Selector & Filters */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-end">
            <div className="flex-1">
              <Label className="block mb-1">Modelo a Analizar</Label>
              <Select value={selectedModelKey} onValueChange={setSelectedModelKey}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecciona un modelo" />
                </SelectTrigger>
                <SelectContent>
                  {models.map((m) => (
                    <SelectItem key={m.key} value={m.key}>
                      {m.model} {m.variant && `• ${m.variant}`} {m.capacity && `• ${m.capacity}`}
                      {m.edition && `• ${m.edition}`} ({m.count} precios)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2 sm:grid-cols-4">
              <Select value={filterCondition} onValueChange={setFilterCondition}>
                <SelectTrigger>
                  <SelectValue placeholder="Estado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Todos</SelectItem>
                  {CONDITIONS.map((c) => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterPlatform} onValueChange={setFilterPlatform}>
                <SelectTrigger>
                  <SelectValue placeholder="Plataforma" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Todas</SelectItem>
                  {PLATFORMS.map((p) => (
                    <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="showOnlySold"
                  checked={showOnlySold}
                  onChange={(e) => setShowOnlySold(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                />
                <Label htmlFor="showOnlySold" className="cursor-pointer text-sm">Solo vendidos</Label>
              </div>
            </div>
            <Button variant="outline" onClick={() => { setSearch(''); setFilterModel(''); setFilterCondition(''); setFilterPlatform(''); setShowOnlySold(false); }}>
              <X className="h-4 w-4 mr-2" />
              Limpiar
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Stats Cards */}
      {stats && stats.count > 0 && (
        <div className="grid gap-4 md:grid-cols-6">
          <StatCard title="Mínimo" value={formatCurrency(stats.min)} icon={TrendingDown} color="red" />
          <StatCard title="Máximo" value={formatCurrency(stats.max)} icon={TrendingUp} color="green" />
          <StatCard title="Media" value={formatCurrency(stats.mean)} icon={Minus} color="blue" />
          <StatCard title="Mediana" value={formatCurrency(stats.median)} icon={Minus} color="purple" />
          <StatCard title="Rango" value={formatCurrency(stats.range)} icon={Minus} color="orange" />
          <StatCard title="Precio Recomendado" value={formatCurrency(stats.recommendedSalePrice)} icon={TrendingUp} color="emerald" />
        </div>
      )}

      {/* Tabs for Listed vs Sold */}
      <Tabs defaultValue="all" className="space-y-4">
        <TabsList>
          <TabsTrigger value="all">Todos ({filteredPrices.length})</TabsTrigger>
          <TabsTrigger value="listed">Anunciados ({filteredPrices.filter(p => !p.isSold).length})</TabsTrigger>
          <TabsTrigger value="sold">Vendidos ({filteredPrices.filter(p => p.isSold).length})</TabsTrigger>
        </TabsList>

        <TabsContent value="all">
          <PriceTable prices={filteredPrices} />
        </TabsContent>
        <TabsContent value="listed">
          <PriceTable prices={filteredPrices.filter(p => !p.isSold)} />
        </TabsContent>
        <TabsContent value="sold">
          <PriceTable prices={filteredPrices.filter(p => p.isSold)} />
        </TabsContent>
      </Tabs>

      {/* Stats Detail for Selected Model */}
      {stats && stats.count > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Análisis Detallado: {selectedModel.model} {selectedModel.variant && `• ${selectedModel.variant}`} {selectedModel.capacity && `• ${selectedModel.capacity}`} {selectedModel.edition && `• ${selectedModel.edition}`}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="p-4 rounded-lg border bg-muted/50">
                <h4 className="font-medium mb-2">Precios Anunciados ({stats.listedPrices.length})</h4>
                <div className="space-y-1 text-sm font-mono">
                  {stats.listedPrices.slice(0, 10).map((p, i) => (
                    <div key={i} className="flex justify-between">
                      <span>#{i + 1}</span>
                      <span>{formatCurrency(p)}</span>
                    </div>
                  ))}
                  {stats.listedPrices.length > 10 && <span className="text-muted-foreground">... y {stats.listedPrices.length - 10} más</span>}
                </div>
              </div>
              <div className="p-4 rounded-lg border bg-muted/50">
                <h4 className="font-medium mb-2">Precios Vendidos ({stats.soldPrices.length})</h4>
                <div className="space-y-1 text-sm font-mono">
                  {stats.soldPrices.slice(0, 10).map((p, i) => (
                    <div key={i} className="flex justify-between">
                      <span>#{i + 1}</span>
                      <span>{formatCurrency(p)}</span>
                    </div>
                  ))}
                  {stats.soldPrices.length > 10 && <span className="text-muted-foreground">... y {stats.soldPrices.length - 10} más</span>}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-lg border bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800">
              <h4 className="font-medium mb-2">Recomendación</h4>
              <p className="text-sm text-muted-foreground">
                Basado en {stats.count} registros ({stats.soldPrices.length} vendidos, {stats.listedPrices.length} anunciados):
              </p>
              <p className="text-lg font-bold text-green-700 dark:text-green-400">
                Precio de reventa recomendado: {formatCurrency(stats.recommendedSalePrice)}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                {stats.soldPrices.length > 0
                  ? `La mediana de precios reales de venta es ${formatCurrency(stats.median)}.`
                  : `No hay precios de venta confirmados. La media de precios anunciados es ${formatCurrency(stats.mean)} (reducido 5% para estimar precio real).`}
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function StatCard({
  title,
  value,
  icon: Icon,
  color,
}: {
  title: string
  value: string
  icon: React.ComponentType<{ className?: string }>
  color: 'red' | 'green' | 'blue' | 'purple' | 'orange' | 'emerald'
}) {
  const colors = {
    red: 'bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800 text-red-700 dark:text-red-400',
    green: 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800 text-green-700 dark:text-green-400',
    blue: 'bg-blue-50 border-blue-200 dark:bg-blue-900/20 dark:border-blue-800 text-blue-700 dark:text-blue-400',
    purple: 'bg-purple-50 border-purple-200 dark:bg-purple-900/20 dark:border-purple-800 text-purple-700 dark:text-purple-400',
    orange: 'bg-orange-50 border-orange-200 dark:bg-orange-900/20 dark:border-orange-800 text-orange-700 dark:text-orange-400',
    emerald: 'bg-emerald-50 border-emerald-200 dark:bg-emerald-900/20 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400',
  }

  return (
    <div className={cn('p-4 rounded-lg border text-center', colors[color])}>
      <Icon className="h-5 w-5 mx-auto mb-2" />
      <p className="text-sm font-medium text-muted-foreground">{title}</p>
      <p className="text-xl font-bold">{value}</p>
    </div>
  )
}

function PriceTable({ prices }: { prices: MarketPrice[] }) {
  if (prices.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6 text-center py-8">
          <p className="text-muted-foreground">No hay precios que coincidan con los filtros</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Modelo</TableHead>
                <TableHead>Variante</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Plataforma</TableHead>
                <TableHead className="text-right">Precio Anunciado</TableHead>
                <TableHead className="text-right">Precio Vendido</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Notas</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {prices.map((price) => (
                <TableRow key={price.id}>
                  <TableCell className="font-medium">{price.model}</TableCell>
                  <TableCell>{price.variant || '-'}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs">{getConditionLabel(price.condition)}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{getPlatformLabel(price.platform)}</Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono">{formatCurrency(price.listedPrice)}</TableCell>
                  <TableCell className="text-right font-mono">
                    {price.soldPrice ? (
                      <span className="text-green-600 font-medium">{formatCurrency(price.soldPrice)}</span>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {new Date(price.date).toLocaleDateString('es-ES')}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground max-w-xs truncate">
                    {price.notes || '-'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}