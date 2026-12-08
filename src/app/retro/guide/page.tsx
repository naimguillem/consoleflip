'use client'

import * as React from 'react'
import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatCurrency } from '@/lib/calculations'
import { cn } from '@/lib/utils'
import {
  Search,
  Filter,
  X,
  Gamepad2,
  Package,
  Target,
  TrendingUp,
  Loader2,
  ChevronRight,
  Database,
} from 'lucide-react'
import Link from 'next/link'

const FAMILIES = [
  { value: 'NDS', label: 'Nintendo DS' },
  { value: 'NDS_LITE', label: 'Nintendo DS Lite' },
  { value: 'NDSI', label: 'Nintendo DSi' },
  { value: 'NDSI_XL', label: 'Nintendo DSi XL' },
  { value: 'N3DS', label: 'Nintendo 3DS' },
  { value: 'N3DS_XL', label: 'Nintendo 3DS XL' },
  { value: 'N2DS', label: 'Nintendo 2DS' },
  { value: 'NEW_N3DS', label: 'New Nintendo 3DS' },
  { value: 'NEW_N3DS_XL', label: 'New Nintendo 3DS XL' },
  { value: 'NEW_N2DS_XL', label: 'New Nintendo 2DS XL' },
  { value: 'GB_DMG', label: 'Game Boy (DMG)' },
  { value: 'GB_POCKET', label: 'Game Boy Pocket' },
  { value: 'GB_COLOR', label: 'Game Boy Color' },
  { value: 'GBA', label: 'Game Boy Advance' },
  { value: 'GBA_SP_AGS001', label: 'GBA SP AGS-001 (Frontlit)' },
  { value: 'GBA_SP_AGS101', label: 'GBA SP AGS-101 (Backlit)' },
  { value: 'GB_MICRO', label: 'Game Boy Micro' },
  { value: 'PSP_1000', label: 'PSP-1000 (Fat)' },
  { value: 'PSP_2000', label: 'PSP-2000 Slim & Lite' },
  { value: 'PSP_3000', label: 'PSP-3000' },
  { value: 'PSP_GO', label: 'PSP Go' },
  { value: 'VITA_1000', label: 'PS Vita 1000 (OLED)' },
  { value: 'VITA_2000', label: 'PS Vita 2000 (Slim/LCD)' },
  { value: 'NES', label: 'NES / Famicom' },
  { value: 'SNES', label: 'Super Nintendo (SNES)' },
  { value: 'N64', label: 'Nintendo 64' },
  { value: 'GAMECUBE', label: 'Nintendo GameCube' },
]

const CONDITIONS = [
  { value: 'MINT', label: 'Mint (Como nuevo)' },
  { value: 'EXCELLENT', label: 'Excellent' },
  { value: 'GOOD', label: 'Good' },
  { value: 'FAIR', label: 'Fair' },
  { value: 'POOR', label: 'Poor' },
  { value: 'FOR_PARTS', label: 'Para piezas' },
  { value: 'SEALED', label: 'Sellado' },
  { value: 'CIB', label: 'Complete In Box (CIB)' },
  { value: 'COMPLETE_NO_BOX', label: 'Completo sin caja' },
  { value: 'CARTRIDGE_ONLY', label: 'Solo cartucho/disco' },
  { value: 'BOX_ONLY', label: 'Solo caja' },
  { value: 'MANUAL_ONLY', label: 'Solo manual' },
  { value: 'CASE_ONLY', label: 'Solo estuche' },
]

const REGIONS = [
  { value: 'PAL_ES', label: 'PAL España' },
  { value: 'PAL_UK', label: 'PAL UK' },
  { value: 'PAL_FR', label: 'PAL Francia' },
  { value: 'PAL_DE', label: 'PAL Alemania' },
  { value: 'PAL_IT', label: 'PAL Italia' },
  { value: 'PAL_NL', label: 'PAL Países Bajos' },
  { value: 'PAL_EU_MULTI', label: 'PAL EU Multi' },
  { value: 'NTSC_U', label: 'NTSC-U (América)' },
  { value: 'NTSC_J', label: 'NTSC-J (Japón)' },
  { value: 'NTSC_KR', label: 'NTSC-KR (Corea)' },
  { value: 'REGION_FREE', label: 'Region Free' },
  { value: 'UNKNOWN', label: 'Desconocida' },
]

interface ConsoleModel {
  id: string
  slug: string
  family: string
  commercialName: string
  modelCode: string | null
  manufacturer: string
  colors: string[]
  distinguishingFeatures: string[]
  releaseDate: string | null
  releaseRegion: string[]
  _count: { variants: number; priceEntries: number }
  variants: ConsoleVariant[]
}

interface ConsoleVariant {
  id: string
  variantName: string
  color: string | null
  edition: string | null
  condition: string
  region: string
  subRegion: string | null
  _count: { priceEntries: number; priceAggregates: number }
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
}

interface Game {
  id: string
  slug: string
  title: string
  platformFamily: string
  productCode: string | null
  barcode: string | null
  edition: string | null
  variant: string | null
  region: string
  _count: { variants: number; priceEntries: number }
  variants: GameVariant[]
}

interface GameVariant {
  id: string
  condition: string
  completeness: string
  region: string
  subRegion: string | null
  _count: { priceEntries: number; priceAggregates: number }
  priceAggregate?: PriceAggregate | null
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
  return <Badge variant={variants[confidence] || 'outline'}>{labels[confidence] || confidence}</Badge>
}

function getConditionLabel(condition: string) {
  return CONDITIONS.find(c => c.value === condition)?.label || condition
}

function getRegionLabel(region: string) {
  return REGIONS.find(r => r.value === region)?.label || region
}

function getFamilyLabel(family: string) {
  return FAMILIES.find(f => f.value === family)?.label || family
}

function formatPrice(cents: number | null): string {
  if (!cents) return '—'
  return formatCurrency(cents / 100)
}

export default function RetroGuidePage() {
  const [search, setSearch] = useState('')
  const [filterFamily, setFilterFamily] = useState('')
  const [filterCondition, setFilterCondition] = useState('')
  const [filterRegion, setFilterRegion] = useState('')
  const [filterType, setFilterType] = useState<'consoles' | 'games'>('consoles')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [consoles, setConsoles] = useState<ConsoleModel[]>([])
  const [games, setGames] = useState<Game[]>([])

  const fetchData = useCallback(async () => {
    try {
      setLoading(true)
      const [consolesRes, gamesRes] = await Promise.all([
        fetch('/api/retro/console-models?limit=100'),
        fetch('/api/retro/games?limit=100'),
      ])
      if (!consolesRes.ok) throw new Error('Error cargando consolas')
      if (!gamesRes.ok) throw new Error('Error cargando juegos')
      const consolesData = await consolesRes.json()
      const gamesData = await gamesRes.json()
      setConsoles(consolesData.models || [])
      setGames(gamesData.games || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const filteredConsoles = consoles
    .filter(c => {
      if (search && !c.commercialName.toLowerCase().includes(search.toLowerCase()) &&
          !c.family.toLowerCase().includes(search.toLowerCase()) &&
          !c.modelCode?.toLowerCase().includes(search.toLowerCase())) {
        return false
      }
      if (filterFamily && c.family !== filterFamily) return false
      return true
    })
    .sort((a, b) => a.commercialName.localeCompare(b.commercialName))

  const filteredGames = games
    .filter(g => {
      if (search && !g.title.toLowerCase().includes(search.toLowerCase()) &&
          !g.platformFamily.toLowerCase().includes(search.toLowerCase()) &&
          !g.productCode?.toLowerCase().includes(search.toLowerCase())) {
        return false
      }
      if (filterFamily && g.platformFamily !== filterFamily) return false
      return true
    })
    .sort((a, b) => a.title.localeCompare(b.title))

  if (loading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Retro Price Guide</h1>
            <p className="text-muted-foreground">Base de conocimiento de precios para compraventa retro en España</p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map(i => (
            <Card key={i}><CardContent className="pt-6"><div className="h-20 animate-pulse bg-muted" /></CardContent></Card>
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Retro Price Guide</h1>
            <p className="text-muted-foreground">Base de conocimiento de precios para compraventa retro en España</p>
          </div>
        </div>
        <Card className="border-destructive/50">
          <CardContent className="pt-6 text-center py-8">
            <Database className="h-12 w-12 mx-auto mb-4 text-destructive" />
            <p className="text-destructive font-medium mb-2">Error cargando datos</p>
            <p className="text-sm text-muted-foreground mb-4">{error}</p>
            <Button onClick={fetchData}>Reintentar</Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Retro Price Guide</h1>
          <p className="text-muted-foreground">Base de conocimiento de precios para compraventa retro en España</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href="/retro/import">
              <Database className="h-4 w-4 mr-2" />
              Importar CSV
            </Link>
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-end">
            <div className="flex-1">
              <Label htmlFor="search" className="sr-only">Buscar</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="search"
                  placeholder="Buscar por nombre, modelo, código..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-4">
              <Select value={filterType} onValueChange={v => setFilterType(v as 'consoles' | 'games')}>
                <SelectTrigger><SelectValue placeholder="Tipo" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="consoles">Consolas</SelectItem>
                  <SelectItem value="games">Juegos</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterFamily} onValueChange={setFilterFamily}>
                <SelectTrigger><SelectValue placeholder="Familia / Plataforma" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Todas</SelectItem>
                  {FAMILIES.map(f => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={filterCondition} onValueChange={setFilterCondition}>
                <SelectTrigger><SelectValue placeholder="Condición" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Todas</SelectItem>
                  {CONDITIONS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={filterRegion} onValueChange={setFilterRegion}>
                <SelectTrigger><SelectValue placeholder="Región" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Todas</SelectItem>
                  {REGIONS.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button variant="outline" onClick={() => { setSearch(''); setFilterFamily(''); setFilterCondition(''); setFilterRegion(''); }}>
              <X className="h-4 w-4 mr-2" />
              Limpiar
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={filterType} onValueChange={v => setFilterType(v as 'consoles' | 'games')} className="space-y-4">
        <TabsList>
          <TabsTrigger value="consoles">
            <Gamepad2 className="h-4 w-4 mr-2" />
            Consolas ({filteredConsoles.length})
          </TabsTrigger>
          <TabsTrigger value="games">
            <Package className="h-4 w-4 mr-2" />
            Juegos ({filteredGames.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="consoles">
          {filteredConsoles.length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-center py-12">
                <Gamepad2 className="h-12 w-12 mx-auto mb-4 text-muted-foreground/30" />
                <p className="text-lg font-medium mb-2">No se encontraron consolas</p>
                <p className="text-muted-foreground">Prueba ajustando los filtros o la búsqueda</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredConsoles.map(console => (
                <ConsoleCard key={console.id} console={console} />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="games">
          {filteredGames.length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-center py-12">
                <Package className="h-12 w-12 mx-auto mb-4 text-muted-foreground/30" />
                <p className="text-lg font-medium mb-2">No se encontraron juegos</p>
                <p className="text-muted-foreground">Prueba ajustando los filtros o la búsqueda</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredGames.map(game => (
                <GameCard key={game.id} game={game} />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

function ConsoleCard({ console }: { console: ConsoleModel }) {
  const bestVariant = console.variants
    .filter(v => v.priceAggregate?.soldCount && v.priceAggregate.soldCount > 0)
    .sort((a, b) => (b.priceAggregate?.recommendedSellPrice || 0) - (a.priceAggregate?.recommendedSellPrice || 0))[0]

  const price = bestVariant?.priceAggregate?.recommendedSellPrice
  const confidence = bestVariant?.priceAggregate?.confidence
  const variantCount = console.variants.length

  return (
    <Link href={`/retro/guide/console/${console.slug}`}>
      <Card className="group relative overflow-hidden transition-all duration-300 hover:shadow-lg h-full">
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex-1 min-w-0">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">
                {getFamilyLabel(console.family)}
              </p>
              <h3 className="font-semibold text-lg truncate group-hover:text-primary transition-colors">
                {console.commercialName}
              </h3>
              {console.modelCode && (
                <p className="text-xs text-muted-foreground font-mono mt-1">{console.modelCode}</p>
              )}
            </div>
            <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
              <Gamepad2 className="h-5 w-5" />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-3">
            {console.colors.slice(0, 4).map(color => (
              <Badge key={color} variant="outline" className="text-xs px-2 py-0.5">{color}</Badge>
            ))}
            {console.colors.length > 4 && (
              <Badge variant="outline" className="text-xs px-2 py-0.5">+{console.colors.length - 4} más</Badge>
            )}
          </div>

          <div className="flex items-center justify-between pt-3 border-t">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-muted-foreground">{variantCount} variantes</span>
              <Badge variant="outline" className="text-xs">{console._count.variants} en catálogo</Badge>
            </div>
            <div className="flex items-center gap-2 text-right">
              {price && (
                <>
                  <span className="text-lg font-bold text-primary">{formatCurrency(price)}</span>
                  <span className="text-xs text-muted-foreground">/ ud</span>
                </>
              )}
              {confidence && getConfidenceBadge(confidence)}
            </div>
          </div>

          <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
        </CardContent>
      </Card>
    </Link>
  )
}

function GameCard({ game }: { game: Game }) {
  const bestVariant = game.variants
    .filter(v => v.priceAggregate?.soldCount && v.priceAggregate.soldCount > 0)
    .sort((a, b) => (b.priceAggregate?.recommendedSellPrice || 0) - (a.priceAggregate?.recommendedSellPrice || 0))[0]

  const price = bestVariant?.priceAggregate?.recommendedSellPrice
  const confidence = bestVariant?.priceAggregate?.confidence
  const variantCount = game.variants.length

  return (
    <Link href={`/retro/guide/game/${game.slug}`}>
      <Card className="group relative overflow-hidden transition-all duration-300 hover:shadow-lg h-full">
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex-1 min-w-0">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">
                {getFamilyLabel(game.platformFamily)}
              </p>
              <h3 className="font-semibold text-lg truncate group-hover:text-primary transition-colors">
                {game.title}
              </h3>
              <div className="flex flex-wrap gap-1 mt-1">
                {game.edition && <Badge variant="outline" className="text-xs px-2 py-0.5">{game.edition}</Badge>}
                {game.variant && <Badge variant="outline" className="text-xs px-2 py-0.5">{game.variant}</Badge>}
                {game.productCode && <span className="text-xs text-muted-foreground font-mono">{game.productCode}</span>}
              </div>
            </div>
            <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
              <Package className="h-5 w-5" />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-3">
            <Badge variant="outline" className="text-xs px-2 py-0.5">{getRegionLabel(game.region)}</Badge>
            {(game as any).subRegion && <Badge variant="outline" className="text-xs px-2 py-0.5">{(game as any).subRegion}</Badge>}
            {(game as any).languages?.map((l: string) => <Badge key={l} variant="outline" className="text-xs px-2 py-0.5">{l}</Badge>)}
          </div>

          <div className="flex items-center justify-between pt-3 border-t">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-muted-foreground">{variantCount} variantes</span>
              <Badge variant="outline" className="text-xs">{game._count.variants} en catálogo</Badge>
            </div>
            <div className="flex items-center gap-2 text-right">
              {price && (
                <>
                  <span className="text-lg font-bold text-primary">{formatCurrency(price)}</span>
                  <span className="text-xs text-muted-foreground">/ ud</span>
                </>
              )}
              {confidence && getConfidenceBadge(confidence)}
            </div>
          </div>

          <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
        </CardContent>
      </Card>
    </Link>
  )
}