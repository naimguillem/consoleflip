'use client'

import * as React from 'react'
import { useState, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import {
  Camera,
  Image,
  Upload,
  Search,
  AlertTriangle,
  CheckCircle,
  Loader2,
  ChevronRight,
  ExternalLink,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { recognizeImage } from '@/lib/retro/recognition/client'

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
  { value: 'PAL_ES', label: 'PAL España' },
  { value: 'PAL_UK', label: 'PAL UK' },
  { value: 'PAL_FR', label: 'PAL Francia' },
  { value: 'PAL_DE', label: 'PAL Alemania' },
  { value: 'PAL_IT', label: 'PAL Italia' },
  { value: 'PAL_NL', label: 'PAL Países Bajos' },
  { value: 'PAL_EU_MULTI', label: 'PAL EU Multi' },
  { value: 'NTSC_U', label: 'NTSC-U (América)' },
  { value: 'NTSC_J', label: 'NTSC-J (Japón)' },
  { value: 'REGION_FREE', label: 'Region Free' },
  { value: 'UNKNOWN', label: 'Desconocida' },
]

interface RecognitionResult {
  type: 'CONSOLE' | 'GAME' | 'ACCESSORY' | 'UNKNOWN'
  confidence: number
  matchedId: string
  matchedVariantId?: string
  evidence: {
    textMatches: string[]
    visualFeatures: string[]
    modelCode?: string
    productCode?: string
  }
  warnings: string[]
}

interface ValuationPreview {
  marketValue: number
  maxBuyPrice: number
  recommendedBuy: number
  estimatedSellPrice: number
  netProceeds: number
  grossMargin: number
  roi: number
  comparableCount: number
  sourcesUsed: string[]
  warnings: string[]
}

function formatPrice(cents: number | null): string {
  if (!cents) return '—'
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(cents / 100)
}

function getStatusBadge(status: string) {
  const variants: Record<string, 'default' | 'success' | 'warning' | 'destructive' | 'outline' | 'secondary'> = {
    MATCHED: 'success',
    NEW_CONSOLE: 'secondary',
    NEW_GAME: 'secondary',
    NEW_VARIANT: 'secondary',
    PENDING: 'warning',
    AMBIGUOUS: 'warning',
    INVALID_DATA: 'destructive',
    SKIPPED: 'outline',
    IMPORTED: 'success',
    ERROR: 'destructive',
  }
  const labels: Record<string, string> = {
    MATCHED: 'Coincide',
    NEW_CONSOLE: 'Nueva consola',
    NEW_GAME: 'Nuevo juego',
    NEW_VARIANT: 'Nueva variante',
    PENDING: 'Pendiente',
    AMBIGUOUS: 'Ambiguo',
    INVALID_DATA: 'Datos inválidos',
    SKIPPED: 'Saltado',
    IMPORTED: 'Importado',
    ERROR: 'Error',
  }
  return <Badge variant={variants[status] || 'outline'} className="text-xs">{labels[status] || status}</Badge>
}

function getMethodBadge(method: string) {
  const labels: Record<string, string> = {
    EXACT_CODE: 'Código exacto',
    EXACT_BARCODE: 'Código barras exacto',
    FUZZY_TITLE: 'Título similar',
    FUZZY_MODEL: 'Modelo similar',
    MANUAL: 'Manual',
    AI_SUGGESTED: 'IA sugerida',
    NONE: 'Sin match',
  }
  return <Badge variant="outline" className="text-xs">{labels[method] || method}</Badge>
}

function formatPrice(cents: number | null): string {
  if (!cents) return '—'
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(cents / 100)
}

export default function ScanPage() {
  const [image, setImage] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [results, setResults] = useState<RecognitionResult[]>([])
  const [selectedResult, setSelectedResult] = useState<RecognitionResult | null>(null)
  const [valuation, setValuation] = useState<any | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [condition, setCondition] = useState<'GOOD'>('GOOD')
  const [region, setRegion] = useState<'PAL_ES'>('PAL_ES')

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (!file.type.startsWith('image/')) {
        alert('Por favor selecciona un archivo de imagen')
        return
      }
      if (file.size > 10 * 1024 * 1024) {
        alert('La imagen no debe superar 10MB')
        return
      }
      setImage(file)
      setPreview(URL.createObjectURL(file))
      setResults([])
      setSelectedResult(null)
      setValuation(null)
      setError(null)
    }
  }

  const handleScan = async () => {
    if (!image) return
    setLoading(true)
    setError(null)
    try {
      const results = await recognizeImage(image)
      setResults(results)
      if (results.length > 0) {
        setSelectedResult(results[0])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error escaneando')
    } finally {
      setLoading(false)
    }
  }

  const handleSelectResult = (result: RecognitionResult) => {
    setSelectedResult(result)
    setValuation(null)
  }

  const handleValuate = async () => {
    if (!selectedResult) return
    setLoading(true)
    try {
      const res = await fetch('/api/retro/valuation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consoleVariantId: selectedResult.type === 'CONSOLE' ? selectedResult.matchedId : undefined,
          gameVariantId: selectedResult.type === 'GAME' ? selectedResult.matchedId : undefined,
          condition: condition as any,
          region: region as any,
        }),
      })
      if (!res.ok) throw new Error('Error calculando valoración')
      const data = await res.json()
      setValuation(data)
    } catch (err) {
      alert('Error: ' + (err instanceof Error ? err.message : 'Error desconocido'))
    } finally {
      setLoading(false)
    }
  }

  const handleClear = () => {
    setImage(null)
    setPreview(null)
    setResults([])
    setSelectedResult(null)
    setValuation(null)
    setError(null)
    setCondition('GOOD')
    setRegion('PAL_ES')
  }

  if (loading && !results.length) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Escáner de Imágenes</h1>
            <p className="text-muted-foreground">Identifica productos y calcula valoración al instante</p>
          </div>
        </div>
        <Card>
          <CardContent className="pt-6">
            <div className="h-64 animate-pulse bg-muted flex items-center justify-center">
              <Loader2 className="h-12 w-12 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Escáner de Imágenes</h1>
          <p className="text-muted-foreground">Identifica productos y calcula valoración al instante</p>
        </div>
        {image && (
          <Button variant="outline" onClick={handleClear}>
            <X className="h-4 w-4 mr-2" />
            Limpiar
          </Button>
        )}
      </div>

      {error && (
        <Card className="border-destructive/50">
          <CardContent className="pt-6 text-center py-4">
            <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-destructive" />
            <p className="text-destructive font-medium mb-2">{error}</p>
            <Button onClick={handleClear}>Intentar con otra imagen</Button>
          </CardContent>
        </Card>
      )}

      {/* Step 1: Upload */}
      <Card>
        <CardHeader>
          <CardTitle>1. Subir imagen</CardTitle>
          <CardDescription>Foto del anuncio, consola, juego o accesorio</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="border-2 border-dashed border-muted rounded-lg p-8 text-center">
            <Input
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              className="hidden"
              id="scan-image"
              disabled={loading}
            />
            <label htmlFor="scan-image" className="cursor-pointer">
              {image ? (
                <>
                  <Image className="h-12 w-12 mx-auto mb-4 text-primary" />
                  <p className="text-lg font-medium mb-2">{image.name}</p>
                </>
              ) : (
                <>
                  <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                  <p className="text-lg font-medium mb-2">Arrastra tu imagen aquí o haz clic para seleccionar</p>
                </>
              )}
              <p className="text-sm text-muted-foreground">Máx. 10MB • JPG, PNG, WebP • Buena iluminación recomendada</p>
            </label>
            {image && !loading && (
              <div className="mt-4 flex justify-center">
                <Button onClick={handleScan} disabled={loading}>
                  <Loader2 className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                  {loading ? 'Analizando...' : 'Escanear imagen'}
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Step 2: Results */}
      {results.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>2. Resultados del escaneo ({results.length})</CardTitle>
            <CardDescription>Selecciona la identificación correcta</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {results.map((result, i) => (
                <Card
                  key={i}
                  className={cn(
                    'cursor-pointer transition-all',
                    selectedResult === result
                      ? 'border-primary ring-2 ring-primary'
                      : 'hover:border-primary/50'
                  )}
                  onClick={() => handleSelectResult(result)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Badge variant={result.confidence > 0.7 ? 'success' : result.confidence > 0.4 ? 'warning' : 'outline'}>
                            {Math.round(result.confidence * 100)}%
                          </Badge>
                          <Badge variant="outline">{result.type}</Badge>
                          {result.type === 'CONSOLE' && <Package className="h-4 w-4" />}
                          {result.type === 'GAME' && <Package className="h-4 w-4" />}
                        </div>
                        <div className="space-y-1 text-sm">
                          {result.evidence.textMatches.map((match, idx) => (
                            <p key={idx} className="text-muted-foreground font-mono text-xs">{match}</p>
                          ))}
                          {result.evidence.visualFeatures.map((feat, idx) => (
                            <p key={idx} className="text-muted-foreground text-xs">👁 {feat}</p>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {selectedResult === result && <CheckCircle className="h-5 w-5 text-primary" />}
                        {result.warnings.map((w, idx) => (
                          <Badge key={idx} variant="outline" className="text-xs text-destructive">{w}</Badge>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Valuation */}
      {selectedResult && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>3. Valoración</CardTitle>
              <CardDescription>Calcula precio máximo de compra y beneficio esperado</CardDescription>
            </div>
            <Badge variant="outline">{selectedResult.type}</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label>Condición</Label>
                <Select value={condition} onValueChange={v => setCondition(v as any)}>
                  <SelectTrigger><SelectValue placeholder="Condición" /></SelectTrigger>
                  <SelectContent>
                    {CONDITIONS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Región</Label>
                <Select value={region} onValueChange={v => setRegion(v as any)}>
                  <SelectTrigger><SelectValue placeholder="Región" /></SelectTrigger>
                  <SelectContent>
                    {REGIONS.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button onClick={handleValuate} disabled={loading || !selectedResult}>
              <Loader2 className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Calculando...' : 'Calcular valoración'}
            </Button>

            {valuation && (
              <div className="grid gap-4 md:grid-cols-3 p-4 bg-muted/50 rounded-lg">
                <div className="text-center">
                  <p className="text-sm text-muted-foreground">Precio máx. compra</p>
                  <p className="text-2xl font-bold text-destructive">{valuation.maxBuyPrice ? formatCurrency(valuation.maxBuyPrice / 100) : '—'}</p>
                </div>
                <div className="text-center">
                  <p className="text-sm text-muted-foreground">Precio compra recomendado</p>
                  <p className="text-2xl font-bold text-green-600">{valuation.recommendedBuy ? formatCurrency(valuation.recommendedBuy / 100) : '—'}</p>
                </div>
                <div className="text-center">
                  <p className="text-sm text-muted-foreground">Precio venta estimado</p>
                  <p className="text-2xl font-bold text-primary">{valuation.estimatedSellPrice ? formatCurrency(valuation.estimatedSellPrice / 100) : '—'}</p>
                </div>
                <div className="md:col-span-3 grid gap-4 md:grid-cols-4">
                  <div><p className="text-sm text-muted-foreground">ROI</p><p className="text-xl font-bold">{valuation.roi?.toFixed(1)}%</p></div>
                  <div><p className="text-sm text-muted-foreground">Margen neto</p><p className="text-xl font-bold">{valuation.netMargin?.toFixed(1)}%</p></div>
                  <div><p className="text-sm text-muted-foreground">Comparables</p><p className="text-xl font-bold">{valuation.comparableCount}</p></div>
                  <div><p className="text-sm text-muted-foreground">Fuentes</p><p className="text-xl font-bold">{valuation.sourcesUsed.length}</p></div>
                </div>
                {valuation.warnings.length > 0 && (
                  <div className="p-4 bg-warning/10 rounded-lg">
                    <h4 className="font-medium text-warning mb-2">⚠ Advertencias</h4>
                    <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1">
                      {valuation.warnings.map((w, i) => <li key={i}>{w}</li>)}
                    </ul>
                  </div>
                )}
                {selectedResult && !valuation && (
                  <p className="text-center text-muted-foreground py-4">Selecciona condición y región, luego pulsa "Calcular valoración"</p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Image Preview */}
          {image && preview && (
            <Card>
              <CardHeader>
                <CardTitle>Vista previa</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-center">
                  <img src={preview} alt="Preview" className="max-h-96 mx-auto rounded-lg shadow-lg" />
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    )
  )
}

function formatPrice(cents: number | null): string {
  if (!cents) return '—'
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(cents / 100)
}