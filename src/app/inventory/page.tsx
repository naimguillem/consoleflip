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
import { formatCurrency, formatPercent } from '@/lib/calculations'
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

// Demo data
const demoProducts = [
  {
    id: '1',
    name: 'Nintendo Switch OLED',
    model: 'Switch',
    variant: 'OLED',
    capacity: '64GB',
    edition: 'Blanca',
    condition: 'GOOD' as const,
    purchasePrice: 180,
    shippingCost: 8,
    repairCost: 15,
    accessoriesCost: 25,
    otherCosts: 0,
    totalCost: 228,
    purchaseDate: '2025-11-15',
    purchasePlatform: 'VINTED' as const,
    status: 'SOLD' as const,
    salePrice: 320,
    salePlatform: 'WALLAPOP' as const,
    saleDate: '2025-12-20',
    saleFees: 0,
    profit: 92,
    daysToSell: 35,
    notes: 'Comprado a particular. Reparación de joystick.',
    photos: [],
    lotId: null,
  },
  {
    id: '2',
    name: 'PlayStation 5 Digital',
    model: 'PS5',
    variant: 'Digital',
    capacity: '825GB',
    edition: '',
    condition: 'LIKE_NEW' as const,
    purchasePrice: 350,
    shippingCost: 12,
    repairCost: 0,
    accessoriesCost: 0,
    otherCosts: 0,
    totalCost: 362,
    purchaseDate: '2025-12-01',
    purchasePlatform: 'WALLAPOP' as const,
    status: 'LISTED' as const,
    salePrice: 450,
    salePlatform: 'VINTED' as const,
    saleDate: null,
    saleFees: 22.5,
    profit: null,
    daysToSell: null,
    notes: 'En venta en Vinted. 12 visitas en 3 días.',
    photos: [],
    lotId: null,
  },
  {
    id: '3',
    name: 'Game Boy Advance SP AGS-101',
    model: 'GBA',
    variant: 'SP',
    edition: 'AGS-101',
    capacity: '',
    condition: 'FAIR' as const,
    purchasePrice: 65,
    shippingCost: 5,
    repairCost: 20,
    accessoriesCost: 10,
    otherCosts: 0,
    totalCost: 100,
    purchaseDate: '2025-10-20',
    purchasePlatform: 'EBAY' as const,
    status: 'IN_INVENTORY' as const,
    salePrice: null,
    salePlatform: null,
    saleDate: null,
    saleFees: 0,
    profit: null,
    daysToSell: null,
    notes: 'Pendiente de reparar pantalla y carcasa.',
    photos: [],
    lotId: null,
  },
]

type Product = typeof demoProducts[0]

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

  const filteredProducts = demoProducts
    .filter((p) => {
      if (search && !p.name.toLowerCase().includes(search.toLowerCase()) && !p.model.toLowerCase().includes(search.toLowerCase())) {
        return false
      }
      if (filterStatus && p.status !== filterStatus) return false
      if (filterPlatform && p.purchasePlatform !== filterPlatform) return false
      return true
    })

  const totalInvested = filteredProducts.reduce((sum, p) => sum + p.totalCost, 0)
  const totalProfit = filteredProducts.filter(p => p.status === 'SOLD').reduce((sum, p) => sum + (p.profit || 0), 0)
  const totalInventoryValue = filteredProducts.filter(p => p.status !== 'SOLD').reduce((sum, p) => sum + (p.salePrice || p.totalCost), 0)

  const handleEdit = (product: Product) => {
    setEditForm(product)
    setEditingId(product.id)
  }

  const handleSave = () => {
    setEditingId(null)
  }

  const handleDelete = (id: string) => {
    if (confirm('¿Eliminar este producto?')) {
      // In real app, delete from API
    }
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
          <Button>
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
            Lotes (0)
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
                          {product.profit !== null
                            ? formatCurrency(product.profit)
                            : product.salePrice
                            ? formatCurrency(product.salePrice - product.totalCost - (product.saleFees || 0))
                            : '-'}
                          {product.profit !== null && product.profit < 0 && ' (Pérdida)'}
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          {product.profit !== null && product.totalCost > 0
                            ? formatPercent((product.profit / product.totalCost) * 100)
                            : product.salePrice && product.totalCost > 0
                            ? formatPercent(((product.salePrice - product.totalCost - (product.saleFees || 0)) / product.totalCost) * 100)
                            : '-'}
                        </TableCell>
                        <TableCell>{getStatusBadge(product.status)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {product.daysToSell !== null ? `${product.daysToSell} días` : (product.status as string) === 'SOLD' ? 'N/A' : '-'}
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
        </TabsContent>
      </Tabs>
    </div>
  )
}