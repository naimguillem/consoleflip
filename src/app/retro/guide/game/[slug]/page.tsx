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
  AlertCircle,
  Loader2,
  ChevronRight,
  ExternalLink,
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

const COMPLETENESS = [
  { value: 'COMPLETE', label: 'Completo' },
  { value: 'INCOMPLETE', label: 'Incompleto' },
  { value: 'UNKNOWN', label: 'Desconocido' },
]

interface GameDetail {
  id: string
  slug: string
  title: string
  normalizedTitle: string
  platformFamily: string
  productCode: string | null
  barcode: string | null
  developer: string | null
  publisher: string | null
  genre: string | null
  players: number | null
  releaseDate: string | null
  edition: string | null
  variant: string | null
  region: string
  subRegion: string | null
  languages: string[]
  mediaType: string
  description: string | null
  imageUrl: string | null
  imageBackUrl: string | null
  imageCartUrl: string | null
  imageCredit: string | null
  variants: GameVariant[]
}

interface GameVariant {
  id: string
  condition: string
  completeness: string
  includedItems: string[]
  missingItems: string[]
  region: string
  subRegion: string | null
  languages: string[]
  boxVariant: string | null
  sealType: string | null
  cartLabel: string | null
  notes: string | null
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

function getCompletenessLabel(comp: string) {
  return COMPLETENESS.find(c => c.value === comp)?.label || comp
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

export default function GameDetailPage() {
  const params = useParams()
  const slug = params.slug as string
  const [gameData, setGameData] = useState<GameDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'variants' | 'info' | 'history'>('variants')

  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true)
        const res = await fetch(`/api/retro/games/${slug}`)
        if (!res.ok) throw new Error('Juego no encontrado')
        const data = await res.json()
        setGameData(data)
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

  if (error || !gameData) {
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
            <p className="text-destructive font-medium mb-2">{error || 'Juego no encontrado'}</p>
            <Link href="/retro/guide"><Button>Volver al listado</Button></Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  const g = gameData
  const variantsWithPrice = g.variants.filter(v => v.priceAggregate?.soldCount && v.priceAggregate.soldCount > 0)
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
            <p className="text-sm text-muted-foreground uppercase tracking-wider">{g.platformFamily}</p>
            <h1 className="text-3xl font-bold tracking-tight">{g.title}</h1>
            <div className="flex flex-wrap gap-2 mt-1">
              {g.edition && <Badge variant="outline" className="text-xs">{g.edition}</Badge>}
              {g.variant && <Badge variant="outline" className="text-xs">{g.variant}</Badge>}
              {g.productCode && <span className="text-xs text-muted-foreground font-mono">{g.productCode}</span>}
              {g.barcode && <span className="text-xs text-muted-foreground font-mono">{g.barcode}</span>}
            </div>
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
                <p className="text-2xl font-bold">{variantsWithPrice.length} / {g.variants.length}</p>
              </div>
              <Package className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Media</p>
                <p className="text-2xl font-bold">{g.mediaType}</p>
              </div>
              <Package className="h-8 w-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="variants">
            <Package className="h-4 w-4 mr-2" />
            Variantes ({g.variants.length})
          </TabsTrigger>
          <TabsTrigger value="info">
            <Package className="h-4 w-4 mr-2" />
            Información
          </TabsTrigger>
          <TabsTrigger value="history">
            <TrendingUp className="h-4 w-4 mr-2" />
            Histórico
          </TabsTrigger>
        </TabsList>

        <TabsContent value="variants" className="mt-4">
          {g.variants.length === 0 ? (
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
                        <TableHead>Condición</TableHead>
                        <TableHead>Completitud</TableHead>
                        <TableHead>Región</TableHead>
                        <TableHead>Sub-región</TableHead>
                        <TableHead>Idiomas</TableHead>
                        <TableHead className="text-right">Ventas</TableHead>
                        <TableHead className="text-right">Precio Venta</TableHead>
                        <TableHead className="text-right">Precio Compra</TableHead>
                        <TableHead>Confianza</TableHead>
                        <TableHead className="text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {g.variants.map(variant => {
                        const agg = variant.priceAggregate
                        return (
                          <TableRow key={variant.id}>
                            <TableCell><Badge variant="outline" className="text-xs">{getConditionLabel(variant.condition)}</Badge></TableCell>
                            <TableCell><Badge variant="outline" className="text-xs">{getCompletenessLabel(variant.completeness)}</Badge></TableCell>
                            <TableCell><Badge variant="outline" className="text-xs">{getRegionLabel(variant.region)}</Badge></TableCell>
                            <TableCell>{variant.subRegion || '—'}</TableCell>
                            <TableCell>{variant.languages.join(', ') || '—'}</TableCell>
                            <TableCell className="text-right">{agg?.soldCount || 0}</TableCell>
                            <TableCell className="text-right font-mono">{agg?.recommendedSellPrice ? formatPrice(agg.recommendedSellPrice) : '—'}</TableCell>
                            <TableCell className="text-right font-mono">{agg?.recommendedBuyPrice ? formatPrice(agg.recommendedBuyPrice) : '—'}</TableCell>
                            <TableCell>{agg?.confidence && getConfidenceBadge(agg.confidence)}</TableCell>
                            <TableCell className="text-right">
                              <Button variant="ghost" size="icon" asChild>
                                <Link href={`/api/retro/games/${g.id}`} target="_blank" rel="noopener noreferrer">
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

        <TabsContent value="info" className="mt-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <InfoCard title="Identificación" items={[
              g.productCode && `Código producto: ${g.productCode}`,
              g.barcode && `Código barras: ${g.barcode}`,
              g.edition && `Edición: ${g.edition}`,
              g.variant && `Variante: ${g.variant}`,
              g.genre && `Género: ${g.genre}`,
              g.developer && `Desarrollador: ${g.developer}`,
              g.publisher && `Editor: ${g.publisher}`,
              g.players && `Jugadores: ${g.players}`,
            ].filter(Boolean)} />
            <InfoCard title="Región e Idiomas" items={[
              `Región: ${getRegionLabel(g.region)}`,
              g.subRegion && `Sub-región: ${g.subRegion}`,
              g.languages.length > 0 && `Idiomas: ${g.languages.join(', ')}`,
            ].filter(Boolean)} />
            <InfoCard title="Lanzamiento" items={[
              g.releaseDate && `Fecha: ${new Date(g.releaseDate).toLocaleDateString('es-ES')}`,
              g.mediaType && `Formato: ${g.mediaType}`,
            ].filter(Boolean)} />
            {g.description && <InfoCard title="Descripción" items={[g.description]} />}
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
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function InfoCard({ title, items }: { title: string; items: string[] }) {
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

function formatPrice(cents: number | null): string {
  if (!cents) return '—'
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(cents / 100)
}