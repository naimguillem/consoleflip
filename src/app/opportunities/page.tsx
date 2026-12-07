'use client'

import * as React from 'react'
import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { formatCurrency, formatPercent } from '@/lib/calculations'
import { evaluateOpportunity } from '@/lib/calculations'
import { cn } from '@/lib/utils'
import {
  Plus,
  Search,
  Filter,
  X,
  Edit,
  Trash2,
  ExternalLink,
  Loader2,
  ChevronRight,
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

const STATUSES = [
  { value: 'PENDING', label: 'Pendiente' },
  { value: 'CONTACTING', label: 'Contactando' },
  { value: 'BOUGHT', label: 'Comprado' },
  { value: 'DISCARDED', label: 'Descartado' },
  { value: 'EXPIRED', label: 'Expirado' },
]

interface Opportunity {
  id: string
  name: string
  model: string
  variant: string | null
  capacity: string | null
  edition: string | null
  platform: string
  url: string
  listedPrice: number
  condition: string
  estimatedMarketPrice: number | null
  maxRecommendedPrice: number | null
  potentialProfit: number | null
  potentialMargin: number | null
  detectionDate: string
  notes: string | null
  status: string
  rating: string
  createdAt: string
  updatedAt: string
  userId: string
}

interface OpportunityEditForm {
  name?: string
  model?: string
  variant?: string
  capacity?: string
  edition?: string
  platform?: string
  listedPrice?: number
  estimatedMarketPrice?: number | null
  condition?: string
  status?: string
  notes?: string
  potentialProfit?: number
  potentialMargin?: number
}

function getRatingBadge(rating: string) {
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

function getStatusBadge(status: string) {
  const variants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning'> = {
    PENDING: 'default',
    CONTACTING: 'secondary',
    BOUGHT: 'success',
    DISCARDED: 'destructive',
    EXPIRED: 'outline',
  }
  return <Badge variant={variants[status] || 'default'}>{STATUSES.find(s => s.value === status)?.label || status}</Badge>
}

function getConditionLabel(condition: string) {
  return CONDITIONS.find(c => c.value === condition)?.label || condition
}

function getPlatformLabel(platform: string) {
  return PLATFORMS.find(p => p.value === platform)?.label || platform
}

export default function OpportunitiesPage() {
  const [opportunities, setOpportunities] = useState<Opportunity[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filterPlatform, setFilterPlatform] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterRating, setFilterRating] = useState('')
  const [sortBy, setSortBy] = useState<'potentialProfit' | 'potentialMargin' | 'detectionDate'>('potentialProfit')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<OpportunityEditForm>({})

  useEffect(() => {
    async function fetchOpportunities() {
      try {
        setLoading(true)
        const response = await fetch('/api/opportunities')
        if (!response.ok) throw new Error('Error al cargar oportunidades')
        const data = await response.json()
        setOpportunities(data)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error desconocido')
      } finally {
        setLoading(false)
      }
    }
    fetchOpportunities()
  }, [])

  const filteredOpportunities = opportunities
    .filter((opp) => {
      if (search && !opp.name.toLowerCase().includes(search.toLowerCase()) && !opp.model.toLowerCase().includes(search.toLowerCase())) {
        return false
      }
      if (filterPlatform && opp.platform !== filterPlatform) return false
      if (filterStatus && opp.status !== filterStatus) return false
      if (filterRating && opp.rating !== filterRating) return false
      return true
    })
    .sort((a, b) => {
      let aVal: number
      let bVal: number

      if (sortBy === 'potentialProfit') {
        aVal = a.potentialProfit ?? 0
        bVal = b.potentialProfit ?? 0
      } else if (sortBy === 'potentialMargin') {
        aVal = a.potentialMargin ?? 0
        bVal = b.potentialMargin ?? 0
      } else {
        aVal = new Date(a.detectionDate).getTime()
        bVal = new Date(b.detectionDate).getTime()
      }

      if (sortOrder === 'asc') {
        return aVal > bVal ? 1 : -1
      }
      return aVal < bVal ? 1 : -1
    })

  const handleEdit = (opp: Opportunity) => {
    const evaluation = evaluateOpportunity(
      opp.listedPrice,
      opp.estimatedMarketPrice ?? null,
      opp.condition,
      opp.platform,
      0,
      0,
      30
    )
    setEditForm({
      ...opp,
      variant: opp.variant ?? undefined,
      capacity: opp.capacity ?? undefined,
      edition: opp.edition ?? undefined,
      notes: opp.notes ?? undefined,
      potentialProfit: evaluation.potentialProfit ?? undefined,
      potentialMargin: evaluation.potentialMargin ?? undefined,
    })
    setEditingId(opp.id)
  }

  const handleSave = async () => {
    if (!editingId) return
    try {
      const response = await fetch(`/api/opportunities/${editingId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      })
      if (!response.ok) throw new Error('Error al guardar')
      const updated = await response.json()
      setOpportunities(prev => prev.map(o => o.id === editingId ? updated : o))
      setEditingId(null)
    } catch (err) {
      alert('Error al guardar: ' + (err instanceof Error ? err.message : 'Error desconocido'))
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('¿Eliminar esta oportunidad?')) return
    try {
      const response = await fetch(`/api/opportunities/${id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error('Error al eliminar')
      setOpportunities(prev => prev.filter(o => o.id !== id))
    } catch (err) {
      alert('Error al eliminar: ' + (err instanceof Error ? err.message : 'Error desconocido'))
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Radar de Oportunidades</h1>
            <p className="text-muted-foreground">Guarda y analiza anuncios interesantes antes de comprar</p>
          </div>
        </div>
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-end">
              <div className="flex-1">
                <Label htmlFor="search" className="sr-only">Buscar</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input id="search" placeholder="Buscar por nombre, modelo..." className="pl-10" disabled />
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-4">
                <Select value={filterPlatform} onValueChange={setFilterPlatform} disabled>
                  <SelectTrigger><SelectValue placeholder="Plataforma" /></SelectTrigger>
                  <SelectContent><SelectItem value="">Todas</SelectItem>{PLATFORMS.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={filterStatus} onValueChange={setFilterStatus} disabled>
                  <SelectTrigger><SelectValue placeholder="Estado" /></SelectTrigger>
                  <SelectContent><SelectItem value="">Todos</SelectItem>{STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={filterRating} onValueChange={setFilterRating} disabled>
                  <SelectTrigger><SelectValue placeholder="Rating" /></SelectTrigger>
                  <SelectContent><SelectItem value="">Todos</SelectItem><SelectItem value="GOOD">Buena oportunidad</SelectItem><SelectItem value="QUESTIONABLE">Dudosa</SelectItem><SelectItem value="NOT_PROFITABLE">No rentable</SelectItem><SelectItem value="UNKNOWN">Desconocido</SelectItem></SelectContent>
                </Select>
                <Select value={sortBy} onValueChange={(v) => setSortBy(v as 'potentialProfit' | 'potentialMargin' | 'detectionDate')} disabled>
                  <SelectTrigger><SelectValue placeholder="Ordenar por" /></SelectTrigger>
                  <SelectContent><SelectItem value="potentialProfit">Beneficio potencial</SelectItem><SelectItem value="potentialMargin">Margen potencial</SelectItem><SelectItem value="detectionDate">Fecha detección</SelectItem></SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <Card key={i}>
              <CardContent>
                <div className="h-20 animate-pulse bg-muted" />
              </CardContent>
            </Card>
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
            <h1 className="text-3xl font-bold tracking-tight">Radar de Oportunidades</h1>
            <p className="text-muted-foreground">Guarda y analiza anuncios interesantes antes de comprar</p>
          </div>
        </div>
        <Card>
          <CardContent className="pt-6 text-center py-8">
            <p className="text-destructive">{error}</p>
            <Button onClick={() => window.location.reload()} className="mt-4">Reintentar</Button>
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
          <h1 className="text-3xl font-bold tracking-tight">Radar de Oportunidades</h1>
          <p className="text-muted-foreground">Guarda y analiza anuncios interesantes antes de comprar</p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Nueva Oportunidad
        </Button>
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
                  placeholder="Buscar por nombre, modelo..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-4">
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
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger>
                  <SelectValue placeholder="Estado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Todos</SelectItem>
                  {STATUSES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterRating} onValueChange={setFilterRating}>
                <SelectTrigger>
                  <SelectValue placeholder="Rating" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Todos</SelectItem>
                  <SelectItem value="GOOD">Buena oportunidad</SelectItem>
                  <SelectItem value="QUESTIONABLE">Dudosa</SelectItem>
                  <SelectItem value="NOT_PROFITABLE">No rentable</SelectItem>
                  <SelectItem value="UNKNOWN">Desconocido</SelectItem>
                </SelectContent>
              </Select>
              <Select value={sortBy} onValueChange={(v) => setSortBy(v as 'potentialProfit' | 'potentialMargin' | 'detectionDate')}>
                <SelectTrigger>
                  <SelectValue placeholder="Ordenar por" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="potentialProfit">Beneficio potencial</SelectItem>
                  <SelectItem value="potentialMargin">Margen potencial</SelectItem>
                  <SelectItem value="detectionDate">Fecha detección</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button variant="outline" onClick={() => { setSearch(''); setFilterPlatform(''); setFilterStatus(''); setFilterRating(''); }}>
              <X className="h-4 w-4 mr-2" />
              Limpiar
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle>Oportunidades ({filteredOpportunities.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredOpportunities.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              {opportunities.length === 0 ? (
                <>
                  <p className="text-lg font-medium mb-2">Todavía no tienes oportunidades guardadas</p>
                  <p className="mb-4">Empieza añadiendo tu primer anuncio para analizar</p>
                  <Button asChild>
                    <a href="/opportunities?new=true">Añadir primera oportunidad</a>
                  </Button>
                </>
              ) : (
                <p>No hay oportunidades que coincidan con los filtros</p>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Producto</TableHead>
                    <TableHead>Plataforma</TableHead>
                    <TableHead className="text-right">Precio Anuncio</TableHead>
                    <TableHead className="text-right">Precio Mercado</TableHead>
                    <TableHead className="text-right">Beneficio Pot.</TableHead>
                    <TableHead className="text-right">Margen Pot.</TableHead>
                    <TableHead>Rating</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Detectado</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredOpportunities.map((opp) => {
                    const evaluation = evaluateOpportunity(
                      opp.listedPrice,
                      opp.estimatedMarketPrice ?? null,
                      opp.condition,
                      opp.platform,
                      0,
                      0,
                      30
                    )
                    return (
                      <TableRow key={opp.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{opp.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {opp.model} {opp.variant && `• ${opp.variant}`} {opp.capacity && `• ${opp.capacity}`}
                              {opp.edition && `• ${opp.edition}`}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{getPlatformLabel(opp.platform)}</Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono">{opp.listedPrice.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })}</TableCell>
                        <TableCell className="text-right font-mono">
                          {opp.estimatedMarketPrice ? opp.estimatedMarketPrice.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' }) : '-'}
                        </TableCell>
                        <TableCell className="text-right font-mono font-medium text-green-600">
                          {evaluation.potentialProfit !== null ? evaluation.potentialProfit.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' }) : '-'}
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          {evaluation.potentialMargin !== null ? `${evaluation.potentialMargin.toFixed(1)}%` : '-'}
                        </TableCell>
                        <TableCell>{getRatingBadge(opp.rating)}</TableCell>
                        <TableCell>{getStatusBadge(opp.status)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {new Date(opp.detectionDate).toLocaleDateString('es-ES')}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button variant="ghost" size="icon" asChild>
                              <a href={opp.url} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="h-4 w-4" />
                              </a>
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => handleEdit(opp)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => handleDelete(opp.id)}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={editingId !== null} onOpenChange={(open) => !open && setEditingId(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar Oportunidad</DialogTitle>
          </DialogHeader>
          {editingId && (
            <form onSubmit={(e) => { e.preventDefault(); handleSave(); }} className="space-y-4 p-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Nombre</Label>
                  <Input value={editForm.name || ''} onChange={(e) => setEditForm({...editForm, name: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <Label>Modelo</Label>
                  <Input value={editForm.model || ''} onChange={(e) => setEditForm({...editForm, model: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <Label>Variante</Label>
                  <Input value={editForm.variant || ''} onChange={(e) => setEditForm({...editForm, variant: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <Label>Plataforma</Label>
                  <Select value={editForm.platform || 'VINTED'} onValueChange={(v) => setEditForm({...editForm, platform: v as OpportunityEditForm['platform']})}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {PLATFORMS.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Precio Anunciado</Label>
                  <Input type="number" step="0.01" value={editForm.listedPrice || 0} onChange={(e) => setEditForm({...editForm, listedPrice: parseFloat(e.target.value)})} />
                </div>
                <div className="space-y-2">
                  <Label>Precio Mercado Estimado</Label>
                  <Input type="number" step="0.01" value={editForm.estimatedMarketPrice || 0} onChange={(e) => setEditForm({...editForm, estimatedMarketPrice: parseFloat(e.target.value)})} />
                </div>
                <div className="space-y-2">
                  <Label>Estado</Label>
                  <Select value={editForm.condition || 'GOOD'} onValueChange={(v) => setEditForm({...editForm, condition: v as OpportunityEditForm['condition']})}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {CONDITIONS.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Estado Oportunidad</Label>
                  <Select value={editForm.status || 'PENDING'} onValueChange={(v) => setEditForm({...editForm, status: v as OpportunityEditForm['status']})}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {STATUSES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Notas</Label>
                <Textarea value={editForm.notes || ''} onChange={(e) => setEditForm({...editForm, notes: e.target.value})} rows={3} />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditingId(null)}>Cancelar</Button>
                <Button type="submit">Guardar</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}