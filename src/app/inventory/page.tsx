'use client'

import * as React from 'react'
import { useState, useEffect, useCallback, useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatCurrency, centsToEuros, formatPercent } from '@/lib/calculations'
import { cn } from '@/lib/utils'
import {
  Plus,
  Search,
  Filter,
  X,
  Edit,
  Trash2,
  Download,
  Package,
  PackagePlus,
  Loader2,
  ChevronLeft,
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
  { value: 'IN_INVENTORY', label: 'En Inventario' },
  { value: 'LISTED', label: 'En Venta' },
  { value: 'SOLD', label: 'Vendido' },
  { value: 'RETURNED', label: 'Devuelto' },
  { value: 'LOST', label: 'Perdido' },
]

type Product = {
  id: string
  name: string
  model: string
  variant?: string
  capacity?: string
  edition?: string
  condition: string
  purchasePrice: number
  shippingCost: number
  repairCost: number
  accessoriesCost: number
  otherCosts: number
  totalCost: number
  purchaseDate: string
  purchasePlatform: string
  status: string
  salePrice?: number
  salePlatform?: string
  saleDate?: string
  saleFees: number
  profit?: number
  daysToSell?: number
  notes?: string
  photos: string[]
  lotId?: string
  isHistorical: boolean
  costKnown: boolean
  costEstimated: boolean
}

type Lot = {
  id: string
  name: string
  purchasePrice: number
  purchaseDate: string
  purchasePlatform: string
  purchaseUrl?: string
  notes?: string
  costAllocationMethod?: string
  totalCostAllocated: boolean
  lotItems: Array<{
    id: string
    name: string
    model?: string
    variant?: string
    condition?: string
    quantity: number
    allocatedCost?: number
  }>
  products: Product[]
}

function getStatusBadge(status: string) {
  const variants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning'> = {
    IN_INVENTORY: 'default',
    LISTED: 'secondary',
    SOLD: 'success',
    RETURNED: 'warning',
    LOST: 'destructive',
  }
  return <Badge variant={variants[status] || 'default'}>{STATUSES.find(s => s.value === status)?.label || status}</Badge>
}

function getConditionLabel(condition: string) {
  return CONDITIONS.find(c => c.value === condition)?.label || condition
}

function getPlatformLabel(platform: string) {
  return PLATFORMS.find(p => p.value === platform)?.label || platform
}

export default function InventoryPage() {
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterPlatform, setFilterPlatform] = useState('')
  const [activeTab, setActiveTab] = useState<'products' | 'lots'>('products')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<Partial<Product>>({})
  const [products, setProducts] = useState<Product[]>([])
  const [lots, setLots] = useState<Lot[]>([])
  const [loading, setLoading] = useState(true)

  // Fetch data
  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const [productsRes, lotsRes] = await Promise.all([
        fetch('/api/products'),
        fetch('/api/lots'),
      ])
      const [productsData, lotsData] = await Promise.all([
        productsRes.json(),
        lotsRes.json(),
      ])
      setProducts(productsData)
      setLots(lotsData)
    } catch (err) {
      console.error('Error fetching inventory:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
        if (search && !p.name.toLowerCase().includes(search.toLowerCase()) && !p.model.toLowerCase().includes(search.toLowerCase())) {
          return false
        }
        if (filterStatus && p.status !== filterStatus) return false
        if (filterPlatform && p.purchasePlatform !== filterPlatform) return false
        return true
      })
      .sort((a, b) => new Date(b.purchaseDate).getTime() - new Date(a.purchaseDate).getTime())
  }, [products, search, filterStatus, filterPlatform])

  const totalInvested = filteredProducts.reduce((sum, p) => sum + p.totalCost, 0)
  const totalProfit = filteredProducts.filter(p => p.status === 'SOLD').reduce((sum, p) => sum + (p.profit || 0), 0)
  const totalInventoryValue = filteredProducts.filter(p => p.status !== 'SOLD').reduce((sum, p) => sum + (p.salePrice || p.totalCost), 0)

  const handleEdit = (product: Product) => {
    setEditForm(product)
    setEditingId(product.id)
  }

  const handleSave = async () => {
    if (!editingId) return
    try {
      const data = {
        ...editForm,
        purchasePrice: Math.round(Number(editForm.purchasePrice) * 100),
        shippingCost: Math.round(Number(editForm.shippingCost) * 100),
        repairCost: Math.round(Number(editForm.repairCost) * 100),
        accessoriesCost: Math.round(Number(editForm.accessoriesCost) * 100),
        otherCosts: Math.round(Number(editForm.otherCosts) * 100),
        salePrice: editForm.salePrice ? Math.round(Number(editForm.salePrice) * 100) : null,
        saleFees: Math.round(Number(editForm.saleFees) * 100),
      }
      const res = await fetch(`/api/products/${editingId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!res.ok) throw new Error('Error al guardar')
      fetchData()
      setEditingId(null)
    } catch (err) {
      alert('Error: ' + (err instanceof Error ? err.message : 'Error desconocido'))
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('¿Eliminar este producto?')) return
    try {
      const res = await fetch(`/api/products/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Error al eliminar')
      fetchData()
    } catch (err) {
      alert('Error: ' + (err instanceof Error ? err.message : 'Error desconocido'))
    }
  }

  if (loading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Inventario y Operaciones</h1>
            <p className="text-muted-foreground">Registra tus compras, ventas y lotes</p>
          </div>
          <Button disabled><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Cargando...</Button>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[1,2,3].map(i => (
            <Card key={i}><CardContent className="pt-6"><Skeleton className="h-4 w-24" /><Skeleton className="h-8 w-3/4 mt-2" /></CardContent></Card>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Inventario y Operaciones</h1>
          <p className="text-muted-foreground">Registra tus compras, ventas y lotes</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Exportar CSV
          </Button>
          <Button onClick={() => { setEditForm({}); setEditingId(null); }}>
            <Plus className="h-4 w-4 mr-2" />
            Nuevo Producto
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Capital Invertido</p>
                <p className="text-2xl font-bold">{formatCurrency(totalInvested)}</p>
              </div>
              <Package className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Beneficio Realizado</p>
                <p className="text-2xl font-bold text-green-600">{formatCurrency(totalProfit)}</p>
              </div>
              <Package className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Valor Inventario Actual</p>
                <p className="text-2xl font-bold">{formatCurrency(totalInventoryValue)}</p>
              </div>
              <Package className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v: string) => setActiveTab(v as 'products' | 'lots')}>
        <TabsList>
          <TabsTrigger value="products">
            <Package className="h-4 w-4 mr-2" />
            Productos ({filteredProducts.length})
          </TabsTrigger>
          <TabsTrigger value="lots">
            <PackagePlus className="h-4 w-4 mr-2" />
            Lotes ({lots.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="products" className="mt-4">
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
                <div className="grid gap-2 sm:grid-cols-3">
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
                  <Select value={filterPlatform} onValueChange={setFilterPlatform}>
                    <SelectTrigger>
                      <SelectValue placeholder="Plataforma compra" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Todas</SelectItem>
                      {PLATFORMS.map((p) => (
                        <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button variant="outline" onClick={() => { setSearch(''); setFilterStatus(''); setFilterPlatform(''); }}>
                  <X className="h-4 w-4 mr-2" />
                  Limpiar
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Table */}
          <Card>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Producto</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="text-right">Coste Total</TableHead>
                      <TableHead className="text-right">Precio Venta</TableHead>
                      <TableHead className="text-right">Beneficio</TableHead>
                      <TableHead className="text-right">Margen</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead>Días Venta</TableHead>
                      <TableHead>Compra</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProducts.map((product) => (
                      <TableRow key={product.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{product.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {product.model} {product.variant && `• ${product.variant}`}
                              {product.capacity && `• ${product.capacity}`}
                              {product.edition && `• ${product.edition}`}
                            </p>
                            <Badge variant="outline" className="mt-1 text-xs">
                              {getConditionLabel(product.condition)}
                            </Badge>
                            {product.costKnown ? (
                              <Badge variant="secondary" className="ml-1">Coste conocido</Badge>
                            ) : product.costEstimated ? (
                              <Badge variant="warning" className="ml-1">Coste estimado</Badge>
                            ) : (
                              <Badge variant="destructive" className="ml-1">Coste desconocido</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{getPlatformLabel(product.purchasePlatform)}</Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono">{formatCurrency(product.totalCost)}</TableCell>
                        <TableCell className="text-right font-mono">
                          {product.salePrice ? formatCurrency(product.salePrice) : '-'}
                        </TableCell>
                        <TableCell className="text-right font-mono font-medium">
                          {product.profit !== null && product.profit !== undefined
                            ? formatCurrency(product.profit)
                            : product.salePrice !== undefined && product.salePrice !== null
                            ? formatCurrency(product.salePrice - product.totalCost - (product.saleFees || 0))
                            : '-'}
                          {product.profit !== null && product.profit !== undefined && product.profit < 0 && ' (Pérdida)'}
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          {product.profit !== null && product.profit !== undefined && product.totalCost > 0
                            ? formatPercent((product.profit / product.totalCost) * 100)
                            : product.salePrice !== undefined && product.salePrice !== null && product.totalCost > 0
                            ? formatPercent(((product.salePrice - product.totalCost - (product.saleFees || 0)) / product.totalCost) * 100)
                            : '-'}
                        </TableCell>
                        <TableCell>{getStatusBadge(product.status)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {product.daysToSell !== null ? `${product.daysToSell} días` : product.status === 'SOLD' ? 'N/A' : '-'}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {new Date(product.purchaseDate).toLocaleDateString('es-ES')}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button variant="ghost" size="icon" onClick={() => handleEdit(product)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => handleDelete(product.id)}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="lots" className="mt-4">
          {lots.length === 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Gestión de Lotes</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-center py-12 text-muted-foreground">
                  <PackagePlus className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No hay lotes registrados</p>
                  <Button className="mt-4" variant="outline">
                    <Plus className="h-4 w-4 mr-2" />
                    Crear primer lote
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {lots.map((lot) => (
                <Card key={lot.id}>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle>{lot.name}</CardTitle>
                      <p className="text-sm text-muted-foreground">
                        {lot.lotItems.length} items • {formatCurrency(lot.purchasePrice)} • {getPlatformLabel(lot.purchasePlatform)}
                        {lot.totalCostAllocated && <Badge variant="success" className="ml-2">Costes repartidos</Badge>}
                      </p>
                    </div>
                    <Button variant="outline" onClick={() => alert('Ver detalle del lote')}>
                      Ver detalle
                    </Button>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Item</TableHead>
                            <TableHead>Modelo</TableHead>
                            <TableHead>Variante</TableHead>
                            <TableHead>Estado</TableHead>
                            <TableHead className="text-right">Cant.</TableHead>
                            <TableHead className="text-right">Coste asignado</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {lot.lotItems.map((item) => (
                            <TableRow key={item.id}>
                              <TableCell className="font-medium">{item.name}</TableCell>
                              <TableCell>{item.model || '-'}</TableCell>
                              <TableCell>{item.variant || '-'}</TableCell>
                              <TableCell><Badge variant="outline">{item.condition ? getConditionLabel(item.condition) : '-'}</Badge></TableCell>
                              <TableCell className="text-right">{item.quantity}</TableCell>
                              <TableCell className="text-right font-mono">
                                {item.allocatedCost ? formatCurrency(item.allocatedCost) : '-'}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse bg-muted rounded", className)} />
}