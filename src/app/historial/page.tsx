'use client'

import * as React from 'react'
import { useState, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatCurrency, formatPercent, calculateTotalCost, calculateNetProfit, calculateMargin, daysBetween } from '@/lib/calculations'
import { cn } from '@/lib/utils'
import * as Papa from 'papaparse'
import {
  Plus,
  Search,
  Filter,
  X,
  Edit,
  Trash2,
  Download,
  Upload,
  FileSpreadsheet,
  Calendar,
  Package,
  DollarSign,
  TrendingUp,
  Eye,
  RotateCcw,
  AlertTriangle,
  CheckCircle,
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
  { value: 'IN_INVENTORY', label: 'En inventario' },
  { value: 'LISTED', label: 'En venta' },
  { value: 'SOLD', label: 'Vendido' },
  { value: 'RETURNED', label: 'Devuelto' },
  { value: 'LOST', label: 'Perdido' },
  { value: 'CANCELLED', label: 'Cancelada' },
]

const HISTORIAL_STATUSES = [
  { value: 'SOLD', label: 'Completada (Vendido)' },
  { value: 'IN_INVENTORY', label: 'Pendiente (En inventario)' },
  { value: 'LISTED', label: 'Pendiente (En venta)' },
  { value: 'CANCELLED', label: 'Cancelada' },
]

function getStatusBadge(status: string) {
  const variants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning'> = {
    IN_INVENTORY: 'default',
    LISTED: 'secondary',
    SOLD: 'success',
    RETURNED: 'warning',
    LOST: 'destructive',
    CANCELLED: 'destructive',
  }
  return <Badge variant={variants[status] || 'default'}>{STATUSES.find(s => s.value === status)?.label || status}</Badge>
}

function getConditionLabel(condition: string) {
  return CONDITIONS.find(c => c.value === condition)?.label || condition
}

function getPlatformLabel(platform: string) {
  return PLATFORMS.find(p => p.value === platform)?.label || platform
}

interface ProductFormData {
  name: string
  model: string
  variant: string
  capacity: string
  edition: string
  condition: string
  purchasePrice: number
  shippingCost: number
  repairCost: number
  accessoriesCost: number
  otherCosts: number
  purchaseDate: string
  purchasePlatform: string
  purchaseUrl: string
  status: string
  salePrice: number | null
  salePlatform: string | null
  saleDate: string | null
  saleFees: number
  notes: string
  photos: string[]
  lotId: string | null
  isHistorical: boolean
}

interface Product {
  id: string
  name: string
  model: string
  variant: string
  capacity: string
  edition: string
  condition: string
  purchasePrice: number
  shippingCost: number
  repairCost: number
  accessoriesCost: number
  otherCosts: number
  totalCost: number
  purchaseDate: string
  purchasePlatform: string
  purchaseUrl: string
  status: string
  salePrice: number | null
  salePlatform: string | null
  saleDate: string | null
  saleFees: number
  profit: number | null
  daysToSell: number | null
  notes: string
  photos: string[]
  lotId: string | null
  isHistorical: boolean
}

const emptyFormData: ProductFormData = {
  name: '',
  model: '',
  variant: '',
  capacity: '',
  edition: '',
  condition: 'GOOD',
  purchasePrice: 0,
  shippingCost: 0,
  repairCost: 0,
  accessoriesCost: 0,
  otherCosts: 0,
  purchaseDate: new Date().toISOString().split('T')[0],
  purchasePlatform: 'VINTED',
  purchaseUrl: '',
  status: 'SOLD',
  salePrice: null,
  salePlatform: null,
  saleDate: null,
  saleFees: 0,
  notes: '',
  photos: [],
  lotId: null,
  isHistorical: true,
}

export default function HistorialPage() {
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterPlatform, setFilterPlatform] = useState('')
  const [filterModel, setFilterModel] = useState('')
  const [activeTab, setActiveTab] = useState<'completed' | 'pending' | 'all'>('all')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [viewingId, setViewingId] = useState<string | null>(null)
  const [formData, setFormData] = useState<ProductFormData>(emptyFormData)
  const [showImportDialog, setShowImportDialog] = useState(false)
  const [importFile, setImportFile] = useState<File | null>(null)
  const [importPreview, setImportPreview] = useState<Record<string, string>[]>([])
  const [isImporting, setIsImporting] = useState(false)

  // Demo data - in real app this would come from API
  const [products, setProducts] = useState<Product[]>([
    {
      id: '1',
      name: 'Nintendo Switch OLED',
      model: 'Switch',
      variant: 'OLED',
      capacity: '64GB',
      edition: 'Blanca',
      condition: 'GOOD',
      purchasePrice: 180,
      shippingCost: 8,
      repairCost: 15,
      accessoriesCost: 25,
      otherCosts: 0,
      totalCost: 228,
      purchaseDate: '2025-11-15',
      purchasePlatform: 'VINTED',
      purchaseUrl: '',
      status: 'SOLD',
      salePrice: 320,
      salePlatform: 'WALLAPOP',
      saleDate: '2025-12-20',
      saleFees: 0,
      profit: 92,
      daysToSell: 35,
      notes: 'Comprado a particular. Reparación de joystick.',
      photos: [],
      lotId: null,
      isHistorical: true,
    },
    {
      id: '2',
      name: 'PlayStation 5 Digital',
      model: 'PS5',
      variant: 'Digital',
      capacity: '825GB',
      edition: '',
      condition: 'LIKE_NEW',
      purchasePrice: 350,
      shippingCost: 12,
      repairCost: 0,
      accessoriesCost: 0,
      otherCosts: 0,
      totalCost: 362,
      purchaseDate: '2025-12-01',
      purchasePlatform: 'WALLAPOP',
      purchaseUrl: '',
      status: 'LISTED',
      salePrice: 450,
      salePlatform: 'VINTED',
      saleDate: null,
      saleFees: 22.5,
      profit: null,
      daysToSell: null,
      notes: 'En venta en Vinted. 12 visitas en 3 días.',
      photos: [],
      lotId: null,
      isHistorical: true,
    },
    {
      id: '3',
      name: 'Game Boy Advance SP AGS-101',
      model: 'GBA',
      variant: 'SP',
      edition: 'AGS-101',
      capacity: '',
      condition: 'FAIR',
      purchasePrice: 65,
      shippingCost: 5,
      repairCost: 20,
      accessoriesCost: 10,
      otherCosts: 0,
      totalCost: 100,
      purchaseDate: '2025-10-20',
      purchasePlatform: 'EBAY',
      purchaseUrl: '',
      status: 'IN_INVENTORY',
      salePrice: null,
      salePlatform: null,
      saleDate: null,
      saleFees: 0,
      profit: null,
      daysToSell: null,
      notes: 'Pendiente de reparar pantalla y carcasa.',
      photos: [],
      lotId: null,
      isHistorical: true,
    },
  ])

  const filteredProducts = products
    .filter((p) => {
      if (activeTab === 'completed' && p.status !== 'SOLD') return false
      if (activeTab === 'pending' && p.status === 'SOLD') return false
      if (search && !p.name.toLowerCase().includes(search.toLowerCase()) && !p.model.toLowerCase().includes(search.toLowerCase())) return false
      if (filterStatus && p.status !== filterStatus) return false
      if (filterPlatform && p.purchasePlatform !== filterPlatform) return false
      if (filterModel && !p.model.toLowerCase().includes(filterModel.toLowerCase())) return false
      return true
    })
    .sort((a, b) => new Date(b.purchaseDate).getTime() - new Date(a.purchaseDate).getTime())

  // Calculate stats
  const completedProducts = products.filter(p => p.status === 'SOLD')
  const pendingProducts = products.filter(p => p.status !== 'SOLD' && p.status !== 'LOST' && p.status !== 'CANCELLED')
  
  const totalProfit = completedProducts.reduce((sum, p) => sum + (p.profit || 0), 0)
  const totalSales = completedProducts.length
  const avgMargin = completedProducts.length > 0 
    ? completedProducts.reduce((sum, p) => sum + (p.profit && p.totalCost ? (p.profit / p.totalCost) * 100 : 0), 0) / completedProducts.length 
    : 0
  const investedCapital = products.reduce((sum, p) => sum + p.totalCost, 0)
  const pendingCount = pendingProducts.length
  const pendingValue = pendingProducts.reduce((sum, p) => sum + (p.salePrice || p.totalCost), 0)

  const handleChange = useCallback((field: string, value: unknown) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }, [])

  const handleEdit = useCallback((product: Product) => {
    setFormData({
      ...product,
      salePrice: product.salePrice ?? null,
      salePlatform: product.salePlatform ?? null,
      saleDate: product.saleDate ?? null,
      lotId: product.lotId ?? null,
    })
    setEditingId(product.id)
  }, [])

  const handleView = useCallback((product: Product) => {
    setViewingId(product.id)
  }, [])

  const handleSave = useCallback(() => {
    const totalCost = calculateTotalCost({
      purchasePrice: formData.purchasePrice,
      shippingCost: formData.shippingCost,
      repairCost: formData.repairCost,
      accessoriesCost: formData.accessoriesCost,
      otherCosts: formData.otherCosts,
    })

    let profit: number | null = null
    let daysToSell: number | null = null

    if (formData.salePrice && formData.saleDate) {
      profit = calculateNetProfit(totalCost, {
        salePrice: formData.salePrice,
        saleFees: formData.saleFees || 0,
      })
      daysToSell = daysBetween(new Date(formData.purchaseDate), new Date(formData.saleDate))
    }

    const updatedProduct = {
      ...formData,
      totalCost,
      profit,
      daysToSell,
    }

    if (editingId) {
      setProducts(prev => prev.map(p => p.id === editingId ? { ...p, ...updatedProduct } : p))
    } else {
      setProducts(prev => [{ ...updatedProduct, id: Date.now().toString() }, ...prev])
    }
    setEditingId(null)
    setFormData(emptyFormData)
  }, [editingId, formData])

  const handleDelete = useCallback((id: string) => {
    if (confirm('¿Eliminar esta operación del historial?')) {
      setProducts(prev => prev.filter(p => p.id !== id))
    }
  }, [])

  const handleExportCSV = useCallback(() => {
    const csvData = filteredProducts.map(p => ({
      'Fecha compra': p.purchaseDate,
      'Producto': p.name,
      'Modelo': p.model,
      'Variante': p.variant || '',
      'Capacidad': p.capacity || '',
      'Edición': p.edition || '',
      'Estado producto': getConditionLabel(p.condition),
      'Plataforma compra': getPlatformLabel(p.purchasePlatform),
      'Precio compra': p.purchasePrice,
      'Envío': p.shippingCost,
      'Reparación': p.repairCost,
      'Accesorios': p.accessoriesCost,
      'Otros gastos': p.otherCosts,
      'Coste total': p.totalCost,
      'Estado operación': p.status === 'SOLD' ? 'Vendido' : p.status === 'LISTED' ? 'En venta' : 'En inventario',
      'Precio venta': p.salePrice || '',
      'Plataforma venta': p.salePlatform ? getPlatformLabel(p.salePlatform) : '',
      'Fecha venta': p.saleDate || '',
      'Comisiones': p.saleFees || 0,
      'Beneficio': p.profit ?? '',
      'Días para vender': p.daysToSell ?? '',
      'Margen %': p.profit && p.totalCost ? ((p.profit / p.totalCost) * 100).toFixed(1) : '',
      'Notas': p.notes || '',
    }))
    const csv = Papa.unparse(csvData)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `consoleflip-historial-${new Date().toISOString().split('T')[0]}.csv`
    link.click()
  }, [filteredProducts])

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setImportFile(file)
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results: { data: unknown[] }) => {
          setImportPreview((results.data as Record<string, string>[]).slice(0, 10))
        }
      })
    }
  }, [])

  const handleImport = useCallback(async () => {
    if (!importFile) return
    setIsImporting(true)
    Papa.parse(importFile, {
      header: true,
      skipEmptyLines: true,
      complete: (results: { data: unknown[] }) => {
        const newProducts = (results.data as Record<string, string>[]).map((row: Record<string, string>, index: number) => {
          const purchasePrice = parseFloat(row['Precio compra']) || 0
          const shippingCost = parseFloat(row['Envío']) || 0
          const repairCost = parseFloat(row['Reparación']) || 0
          const accessoriesCost = parseFloat(row['Accesorios']) || 0
          const otherCosts = parseFloat(row['Otros gastos']) || 0
          const totalCost = purchasePrice + shippingCost + repairCost + accessoriesCost + otherCosts
          const salePrice = parseFloat(row['Precio venta']) || 0
          const saleFees = parseFloat(row['Comisiones']) || 0
          let profit: number | null = null
          let daysToSell: number | null = null
          if (salePrice && row['Fecha venta']) {
            profit = salePrice - totalCost - saleFees
            daysToSell = daysBetween(new Date(row['Fecha compra']), new Date(row['Fecha venta']))
          }
          return {
            id: `import-${Date.now()}-${index}`,
            name: row['Producto'] || '',
            model: row['Modelo'] || '',
            variant: row['Variante'] || '',
            capacity: row['Capacidad'] || '',
            edition: row['Edición'] || '',
            condition: row['Estado'] || 'GOOD',
            purchasePrice,
            shippingCost,
            repairCost,
            accessoriesCost,
            otherCosts,
            totalCost,
            purchaseDate: row['Fecha compra'] || new Date().toISOString().split('T')[0],
            purchasePlatform: row['Plataforma compra'] || 'VINTED',
            purchaseUrl: '',
            status: row['Estado'] === 'Vendido' ? 'SOLD' : row['Estado'] === 'En venta' ? 'LISTED' : 'IN_INVENTORY',
            salePrice: salePrice || null,
            salePlatform: row['Plataforma venta'] || null,
            saleDate: row['Fecha venta'] || null,
            saleFees,
            profit,
            daysToSell,
            notes: row['Notas'] || '',
            photos: [],
            lotId: null,
            purchaseUrl: '',
            isHistorical: true,
          }
        })
        setProducts(prev => [...newProducts, ...prev])
        setImportFile(null)
        setImportPreview([])
        setShowImportDialog(false)
        setIsImporting(false)
      }
    })
  }, [importFile])

  // Pre-compute table rows to avoid JSX parsing issues
  const tableRows = React.useMemo(() => {
    return filteredProducts.map((product) => {
      const margin = product.profit && product.totalCost > 0
        ? (product.profit / product.totalCost) * 100
        : product.salePrice && product.totalCost > 0
        ? ((product.salePrice - product.totalCost - (product.saleFees || 0)) / product.totalCost) * 100
        : 0
      return (
        <TableRow key={product.id}>
          <TableCell className="text-sm text-muted-foreground">
            {new Date(product.purchaseDate).toLocaleDateString('es-ES')}
          </TableCell>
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
            {product.daysToSell !== null ? `${product.daysToSell} días` : product.status === 'SOLD' ? 'N/A' : '-'}
          </TableCell>
          <TableCell className="text-sm text-muted-foreground">
            {new Date(product.purchaseDate).toLocaleDateString('es-ES')}
          </TableCell>
          <TableCell className="text-right">
            <div className="flex items-center justify-end gap-2">
              <Button variant="ghost" size="icon" onClick={() => handleView(product)}>
                <Eye className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => handleEdit(product)}>
                <Edit className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => handleDelete(product.id)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          </TableCell>
        </TableRow>
      )
    })
  }, [filteredProducts])

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Historial de Operaciones</h1>
          <p className="text-muted-foreground">Registro completo de compras y ventas realizadas</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowImportDialog(true)}>
            <Upload className="h-4 w-4 mr-2" />
            Importar CSV
          </Button>
          <Button variant="outline" onClick={handleExportCSV}>
            <Download className="h-4 w-4 mr-2" />
            Exportar CSV
          </Button>
          <Button onClick={() => { setFormData(emptyFormData); setEditingId(null); }}>
            <Plus className="h-4 w-4 mr-2" />
            Nueva operación
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
        <StatCard title="Beneficio Total" value={formatCurrency(totalProfit)} icon={TrendingUp} color="green" />
        <StatCard title="Operaciones" value={totalSales} icon={DollarSign} color="blue" />
        <StatCard title="Rentabilidad Media" value={formatPercent(avgMargin)} icon={TrendingUp} color="purple" />
        <StatCard title="Capital Invertido" value={formatCurrency(investedCapital)} icon={Package} color="orange" />
        <StatCard title="Pendientes" value={pendingCount} icon={AlertTriangle} color="yellow" />
        <StatCard title="Valor Pendiente" value={formatCurrency(pendingValue)} icon={CheckCircle} color="cyan" />
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v: string) => setActiveTab(v as 'completed' | 'pending' | 'all')} className="space-y-4">
        <TabsList>
          <TabsTrigger value="all">Todas ({products.length})</TabsTrigger>
          <TabsTrigger value="completed">Completadas ({completedProducts.length})</TabsTrigger>
          <TabsTrigger value="pending">Pendientes ({pendingProducts.length})</TabsTrigger>
        </TabsList>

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
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger>
                    <SelectValue placeholder="Estado" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Todos</SelectItem>
                    {HISTORIAL_STATUSES.map((s) => (
                      <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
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
                <Input
                  placeholder="Filtrar por modelo"
                  value={filterModel}
                  onChange={(e) => setFilterModel(e.target.value)}
                />
              </div>
              <Button variant="outline" onClick={() => { setSearch(''); setFilterStatus(''); setFilterPlatform(''); setFilterModel(''); }}>
                <X className="h-4 w-4 mr-2" />
                Limpiar
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Table */}
        <Card>
          <CardContent>
            {filteredProducts.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                {products.length === 0 ? (
                  <>
                    <p className="text-lg font-medium mb-2">Todavía no tienes operaciones registradas</p>
                    <p className="mb-4">Empieza añadiendo tu primera operación</p>
                    <Button onClick={() => { setFormData(emptyFormData); setEditingId(null); }}>
                      <Plus className="h-4 w-4 mr-2" />
                      Nueva operación
                    </Button>
                  </>
                ) : (
                  <p>No hay operaciones que coincidan con los filtros</p>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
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
                    {tableRows}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="completed">
          <Card>
            <CardContent className="pt-6 text-center py-8">
              <p className="text-muted-foreground">Selecciona la pestaña "Todas" o "Pendientes" para ver las operaciones</p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pending">
          <Card>
            <CardContent className="pt-6 text-center py-8">
              <p className="text-muted-foreground">Selecciona la pestaña "Todas" o "Completadas" para ver las operaciones</p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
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
  value: string | number
  icon: React.ComponentType<{ className?: string }>
  color: string
}) {
  const colors = {
    green: 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800 text-green-700 dark:text-green-400',
    blue: 'bg-blue-50 border-blue-200 dark:bg-blue-900/20 dark:border-blue-800 text-blue-700 dark:text-blue-400',
    purple: 'bg-purple-50 border-purple-200 dark:bg-purple-900/20 dark:border-purple-800 text-purple-700 dark:text-purple-400',
    orange: 'bg-orange-50 border-orange-200 dark:bg-orange-900/20 dark:border-orange-800 text-orange-700 dark:text-orange-400',
    yellow: 'bg-yellow-50 border-yellow-200 dark:bg-yellow-900/20 dark:border-yellow-800 text-yellow-700 dark:text-yellow-400',
    cyan: 'bg-cyan-50 border-cyan-200 dark:bg-cyan-900/20 dark:border-cyan-800 text-cyan-700 dark:text-cyan-400',
  }

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold">{value}</p>
          </div>
          <div className={cn('p-3 rounded-xl', colors[color as keyof typeof colors] || colors.blue)}>
            <Icon className="h-6 w-6" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}