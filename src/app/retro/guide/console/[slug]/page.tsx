'use client'

import * as React from 'react'
import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatCurrency } from '@/lib/calculations'
import { cn } from '@/lib/utils'
import {
  ArrowLeft,
  Package,
  Target,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  CheckCircle,
  ExternalLink,
  Loader2,
  ChevronRight,
} from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'

const CONDITIONS = [
  { value: 'MINT', label: 'Mint' },
  { value: 'EXCELLENT', label: 'Excellent' },
  { value: 'GOOD', label: 'Good' },
  { value: 'FAIR', label: 'Fair' },
  { value: 'POOR', label: 'Poor' },
  { value: 'FOR_PARTS', label: 'Para piezas' },
  { value: 'SEALED', label: 'Sellado' },
  { value: 'CIB', label: 'CIB' },
  { value: 'COMPLETE_NO_BOX', label: 'Completo sin caja' },
  { value: 'CARTRIDGE_ONLY', label: 'Solo cartucho' },
  { value: 'BOX_ONLY', label: 'Solo caja' },
  { value: 'MANUAL_ONLY', label: 'Solo manual' },
  { value: 'CASE_ONLY', label: 'Solo estuche' },
]

const REGIONS = [
  { value: 'PAL_ES', label: 'PAL ES' },
  { value: 'PAL_UK', label: 'PAL UK' },
  { value: 'PAL_FR', label: 'PAL FR' },
  { value: 'PAL_DE', label: 'PAL DE' },
  { value: 'PAL_IT', label: 'PAL IT' },
  { value: 'PAL_NL', label: 'PAL NL' },
  { value: 'PAL_EU_MULTI', label: 'PAL EU' },
  { value: 'NTSC_U', label: 'NTSC-U' },
  { value: 'NTSC_J', label: 'NTSC-J' },
  { value: 'NTSC_KR', label: 'NTSC-KR' },
  { value: 'REGION_FREE', label: 'Region Free' },
  { value: 'UNKNOWN', label: 'Desconocida' },
]

interface ConsoleDetail {
  id: string
  slug: string
  family: string
  commercialName: string
  modelCode: string | null
  manufacturer: string
  screenType: string | null
  screenSize: string | null
  hasBacklight: boolean | null
  hasFrontlight: boolean | null
  resolution: string | null
  cpu: string | null
  ram: string | null
  storage: string | null
  batteryLife: string | null
  weight: string | null
  dimensions: string | null
  colors: string[]
  distinguishingFeatures: string[]
  releaseDate: string | null
  releaseRegion: string[]
  discontinuedDate: string | null
  playsGamesOf: string[]
  requiresAccessory: string[]
  imageUrl: string | null
  imageCredit: string | null
  notes: string | null
  variants: ConsoleVariant[]
}

interface ConsoleVariant {
  id: string
  variantName: string
  color: string | null
  edition: string | null
  includedItems: string[]
  condition: string
  region: string
  subRegion: string | null
  language: string | null
  priceAggregate?: PriceAggregate | null
}

interface PriceAggregate {
  id: string
  soldCount: number
  soldMedian: number | null
  soldMin: number | null
  soldMax: number | null
  listedCount: number
  listedMedian: number | null
  buybackCount: number
  buybackMedian: number | null
  confidence: string
  lastSaleDate: string | null
  lastUpdated: string
  recommendedBuyPrice: number | null
  recommendedSellPrice: number | null
  targetMarginPct: number
}

function getConditionLabel(condition: string) {
  return CONDITIONS.find(c => c.value === condition)?.label || condition
}

function getRegionLabel(region: string) {
  return REGIONS.find(r => r.value === region)?.label || region
}

function getConfidenceBadge(confidence: string) {
  const variants: Record<string, 'default' | 'success' | 'warning' | 'destructive' | 'outline'> = {
    VERY_HIGH: 'success',
    HIGH: 'success',
    MEDIUM: 'warning',
    LOW: 'destructive',
    VERY_LOW: 'destructive',
  }
  const labels: Record<string, string> = {
    VERY_HIGH: 'Muy Alta',
    HIGH: 'Alta',
    MEDIUM: 'Media',
    LOW: 'Baja',
    VERY_LOW: 'Muy Baja',
  }
  return (
    <Badge variant={variants[confidence] || 'outline'} className="text-xs">
      {labels[confidence] || confidence}
    </Badge>
  )
}

function formatPrice(cents: number | null): string {
  if (!cents) return '—'
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(cents / 100)
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('es-ES')
}

export default function ConsoleDetailPage() {
  const params = useParams()
  const slug = params.slug as string
  const [consoleData, setConsoleData] = useState<ConsoleDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'variants' | 'specs' | 'history'>('variants')

  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true)
        const res = await fetch(`/api/retro/console-models/${slug}`)
        if (!res.ok) throw new Error('Consola no encontrada')
        const data = await res.json()
        setConsoleData(data)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error desconocido')
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [slug])

  if (loading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center gap-4">
          <Link href="/retro/guide">
            <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Cargando...</h1>
          </div>
        </div>
        <Card><CardContent className="pt-6"><div className="h-64 animate-pulse bg-muted" /></CardContent></Card>
      </div>
    )
  }

  if (error || !consoleData) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Link href="/retro/guide">
            <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Error</h1>
          </div>
        </div>
        <Card className="border-destructive/50">
          <CardContent className="pt-6 text-center py-8">
            <p className="text-destructive font-medium mb-2">{error || 'Consola no encontrada'}</p>
            <Link href="/retro/guide"><Button>Volver al listado</Button></Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  const c = consoleData
  const variantsWithPrice = c.variants.filter(v => v.priceAggregate?.soldCount && v.priceAggregate.soldCount > 0)
  const bestSell = variantsWithPrice.sort((a, b) => (b.priceAggregate?.recommendedSellPrice || 0) - (a.priceAggregate?.recommendedSellPrice || 0))[0]
  const bestBuy = variantsWithPrice.sort((a, b) => (a.priceAggregate?.recommendedBuyPrice || 0) - (b.priceAggregate?.recommendedBuyPrice || 0))[0]

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/retro/guide">
            <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
          </Link>
          <div>
            <p className="text-sm text-muted-foreground uppercase tracking-wider">{c.family}</p>
            <h1 className="text-3xl font-bold tracking-tight">{c.commercialName}</h1>
            {c.modelCode && <p className="text-sm text-muted-foreground font-mono">{c.modelCode}</p>}
          </div>
        </div>
        <Link href="/retro/guide">
          <Button variant="outline"><ArrowLeft className="h-4 w-4 mr-2" />Volver al listado</Button>
        </Link>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Mejor precio venta</p>
                <p className="text-2xl font-bold text-primary">{bestSell?.priceAggregate?.recommendedSellPrice ? formatPrice(bestSell.priceAggregate.recommendedSellPrice) : '—'}</p>
              </div>
              <Target className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Mejor precio compra</p>
                <p className="text-2xl font-bold text-green-600">{bestBuy?.priceAggregate?.recommendedBuyPrice ? formatPrice(bestBuy.priceAggregate.recommendedBuyPrice) : '—'}</p>
              </div>
              <Package className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Variantes con precio</p>
                <p className="text-2xl font-bold">{variantsWithPrice.length} / {c.variants.length}</p>
              </div>
              <Package className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Última actualización</p>
                  <p className="text-2xl font-bold">{c.variants[0]?.priceAggregate?.lastUpdated ? new Date(c.variants[0].priceAggregate.lastUpdated).toLocaleDateString('es-ES') : '—'}</p>
                </div>
                <TrendingUp className="h-8 w-8 text-orange-600" />
              </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v: string) => setActiveTab(v as 'variants' | 'specs' | 'history')} className="space-y-4">
        <TabsList>
          <TabsTrigger value="variants">
            <Package className="h-4 w-4 mr-2" />
            Variantes ({c.variants.length})
          </TabsTrigger>
          <TabsTrigger value="specs">
            <Package className="h-4 w-4 mr-2" />
            Especificaciones
          </TabsTrigger>
          <TabsTrigger value="history">
            <TrendingUp className="h-4 w-4 mr-2" />
            Histórico
          </TabsTrigger>
        </TabsList>

        <TabsContent value="variants" className="mt-4">
          {c.variants.length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-center py-12">
                <Package className="h-12 w-12 mx-auto mb-4 text-muted-foreground/30" />
                <p className="text-lg font-medium mb-2">No hay variantes registradas</p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Variante</TableHead>
                        <TableHead>Color</TableHead>
                        <TableHead>Edición</TableHead>
                        <TableHead>Condición</TableHead>
                        <TableHead>Región</TableHead>
                        <TableHead className="text-right">Ventas</TableHead>
                        <TableHead className="text-right">Precio Venta</TableHead>
                        <TableHead className="text-right">Precio Compra</TableHead>
                        <TableHead>Confianza</TableHead>
                        <TableHead className="text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {c.variants.map(variant => {
                        const agg = variant.priceAggregate
                        return (
                          <TableRow key={variant.id}>
                            <TableCell className="font-medium">{variant.variantName}</TableCell>
                            <TableCell>{variant.color || '—'}</TableCell>
                            <TableCell>{variant.edition || 'Standard'}</TableCell>
                            <TableCell><Badge variant="outline" className="text-xs">{getConditionLabel(variant.condition)}</Badge></TableCell>
                            <TableCell><Badge variant="outline" className="text-xs">{getRegionLabel(variant.region)}</Badge></TableCell>
                            <TableCell className="text-right">{agg?.soldCount || 0}</TableCell>
                            <TableCell className="text-right font-mono">{agg?.recommendedSellPrice ? formatCurrency(agg.recommendedSellPrice) : '—'}</TableCell>
                            <TableCell className="text-right font-mono">{agg?.recommendedBuyPrice ? formatCurrency(agg.recommendedBuyPrice) : '—'}</TableCell>
                            <TableCell>{agg?.confidence && getConfidenceBadge(agg.confidence)}</TableCell>
                            <TableCell className="text-right">
                              <Button variant="ghost" size="icon" asChild>
                                <Link href={`/api/retro/console-models/${c.id}`} target="_blank" rel="noopener noreferrer">
                                  <ExternalLink className="h-4 w-4" />
                                </Link>
                              </Button>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="specs" className="mt-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <SpecCard title="Pantalla" items={[
              c.screenType && `Tipo: ${c.screenType}`,
              c.screenSize && `Tamaño: ${c.screenSize}`,
              c.hasBacklight !== null && `Backlight: ${c.hasBacklight ? 'Sí' : 'No'}`,
              c.hasFrontlight !== null && `Frontlight: ${c.hasFrontlight ? 'Sí' : 'No'}`,
              c.resolution && `Resolución: ${c.resolution}`,
            ].filter((x): x is string => !!x)} />
            <SpecCard title="Hardware" items={[
              c.cpu && `CPU: ${c.cpu}`,
              c.ram && `RAM: ${c.ram}`,
              c.storage && `Almacenamiento: ${c.storage}`,
              c.batteryLife && `Batería: ${c.batteryLife}`,
            ].filter((x): x is string => !!x)} />
            <SpecCard title="Físico" items={[
              c.weight && `Peso: ${c.weight}`,
              c.dimensions && `Dimensiones: ${c.dimensions}`,
              c.colors.length > 0 && `Colores: ${c.colors.join(', ')}`,
            ].filter((x): x is string => !!x)} />
            <SpecCard title="Lanzamiento" items={[
              c.releaseDate && `Fecha: ${new Date(c.releaseDate).toLocaleDateString('es-ES')}`,
              c.releaseRegion.length > 0 && `Regiones: ${c.releaseRegion.map(getRegionLabel).join(', ')}`,
              c.discontinuedDate && `Descatalogado: ${new Date(c.discontinuedDate).toLocaleDateString('es-ES')}`,
            ].filter((x): x is string => !!x)} />
            <SpecCard title="Compatibilidad" items={[
              c.playsGamesOf.length > 0 && `Juega: ${c.playsGamesOf.join(', ')}`,
              c.requiresAccessory.length > 0 && `Requiere: ${c.requiresAccessory.join(', ')}`,
            ].filter((x): x is string => !!x)} />
            {c.notes && <SpecCard title="Notas" items={[c.notes]} />}
            {c.distinguishingFeatures.length > 0 && <SpecCard title="Características distintivas" items={c.distinguishingFeatures} />}
          </div>
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Histórico de precios (próximamente)</CardTitle>
            </CardHeader>
            <CardContent className="pt-6 text-center py-8">
              <TrendingUp className="h-12 w-12 mx-auto mb-4 text-muted-foreground/30" />
              <p className="text-lg font-medium mb-2">Gráfico histórico de precios</p>
              <p className="text-muted-foreground mb-4">Se mostrará evolución temporal cuando haya datos suficientes</p>
              <Button variant="outline" asChild>
                <Link href="/api/retro/aggregates?consoleVariantId=all">Ver agregados</Link>
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function SpecCard({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <ul className="space-y-1 text-sm">
          {items.map((item, i) => (
            <li key={i} className="flex items-center gap-2 text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/30" />
              {item}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}