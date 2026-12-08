"use client"

import * as React from "react"
import { useState, useCallback, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableCaption,
} from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { formatCurrency, formatPercent } from "@/lib/calculations"
import { cn } from "@/lib/utils"
import {
  Plus,
  Search,
  Filter,
  Download,
  Upload,
  Trash2,
  Edit,
  Eye,
  AlertTriangle,
  CheckCircle,
  X,
  Package,
  BarChart2,
  DollarSign,
  TrendingUp,
  TrendingDown,
} from "lucide-react"
import { importCSV, exportCSV, emptyFormData, type ProductFormData } from "@/lib/csv"
import { computeProductStats } from "@/lib/stats"

type Tab = "all" | "completed" | "pending"
type Platform = "EBAY" | "WALLAPOP" | "CEX" | "GAME" | "OTHER"
type Status = "PENDING" | "COMPLETED" | "CANCELLED"

const PLATFORMS: Platform[] = ["EBAY", "WALLAPOP", "CEX", "GAME", "OTHER"]
const CONDITIONS = ["MINT", "EXCELLENT", "GOOD", "FAIR", "POOR", "FOR_PARTS", "SEALED", "CIB", "COMPLETE_NO_BOX", "CARTRIDGE_ONLY", "BOX_ONLY", "MANUAL_ONLY", "CASE_ONLY"]
const REGIONS = ["PAL_ES", "PAL_UK", "PAL_FR", "PAL_DE", "PAL_IT", "PAL_NL", "PAL_EU_MULTI", "NTSC_U", "NTSC_J", "REGION_FREE", "UNKNOWN"]

const HISTORIAL_STATUSES = [
  { value: "PENDING", label: "Pendiente" },
  { value: "COMPLETED", label: "Completada" },
  { value: "CANCELLED", label: "Cancelada" },
]

function getPlatformLabel(p: Platform) {
  const labels: Record<Platform, string> = { EBAY: "eBay", WALLAPOP: "Wallapop", CEX: "CEX", GAME: "Game", OTHER: "Otro" }
  return labels[p]
}

function getConditionLabel(c: string) {
  const labels: Record<string, string> = {
    MINT: "Mint", EXCELLENT: "Excellent", GOOD: "Good", FAIR: "Fair", POOR: "Poor",
    FOR_PARTS: "Para piezas", SEALED: "Sellado", CIB: "CIB",
    COMPLETE_NO_BOX: "Completo sin caja", CARTRIDGE_ONLY: "Solo cartucho",
    BOX_ONLY: "Solo caja", MANUAL_ONLY: "Solo manual", CASE_ONLY: "Solo estuche",
  }
  return labels[c] || c
}

function getRegionLabel(r: string) {
  const labels: Record<string, string> = {
    PAL_ES: "PAL España", PAL_UK: "PAL UK", PAL_FR: "PAL Francia", PAL_DE: "PAL Alemania",
    PAL_IT: "PAL Italia", PAL_NL: "PAL Países Bajos", PAL_EU_MULTI: "PAL EU Multi",
    NTSC_U: "NTSC-U", NTSC_J: "NTSC-J", REGION_FREE: "Region Free", UNKNOWN: "Desconocida",
  }
  return labels[r] || r
}

function getStatusBadge(status: Status) {
  const variants: Record<Status, "default" | "success" | "warning" | "destructive" | "outline" | "secondary"> = {
    COMPLETED: "success", PENDING: "warning", CANCELLED: "destructive",
  }
  const labels: Record<Status, string> = { COMPLETED: "Completada", PENDING: "Pendiente", CANCELLED: "Cancelada" }
  return <Badge variant={variants[status]} className="text-xs">{labels[status]}</Badge>
}

interface Product {
  id: string
  name: string
  model: string
  variant?: string
  capacity?: string
  edition?: string
  platform: Platform
  purchaseDate: string
  purchasePrice: number
  shippingCost: number
  fees: number
  totalCost: number
  salePrice?: number
  saleDate?: string
  saleFees?: number
  shippingCostSale?: number
  profit?: number
  roi?: number
  condition: string
  region: string
  status: Status
  notes?: string
  createdAt: string
  updatedAt: string
}

export default function HistorialPage() {
  const [products, setProducts] = useState<Product[]>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("consoleflip_products")
      return saved ? JSON.parse(saved) : []
    }
    return []
  })
  const [activeTab, setActiveTab] = useState<Tab>("all")
  const [search, setSearch] = useState("")
  const [filterStatus, setFilterStatus] = useState("")
  const [filterPlatform, setFilterPlatform] = useState<Platform | "" | string>("")
  const [filterModel, setFilterModel] = useState("")
  const [sortBy, setSortBy] = useState<keyof Product>("purchaseDate")
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formData, setFormData] = useState<ProductFormData>(emptyFormData)
  const [showForm, setShowForm] = useState(false)
  const [importFile, setImportFile] = useState<File | null>(null)
  const [showImportDialog, setShowImportDialog] = useState(false)

  const saveProducts = useCallback((newProducts: Product[]) => {
    setProducts(newProducts)
    localStorage.setItem("consoleflip_products", JSON.stringify(newProducts))
  }, [])

  const handleAdd = useCallback(() => {
    setFormData(emptyFormData)
    setEditingId(null)
    setShowForm(true)
  }, [])

  const handleEdit = useCallback((product: Product) => {
    setFormData({
      name: product.name,
      model: product.model,
      variant: product.variant || "",
      capacity: product.capacity || "",
      edition: product.edition || "",
      platform: product.platform,
      purchaseDate: product.purchaseDate,
      purchasePrice: product.purchasePrice.toString(),
      shippingCost: product.shippingCost.toString(),
      fees: product.fees.toString(),
      salePrice: product.salePrice?.toString() || "",
      saleDate: product.saleDate || "",
      saleFees: product.saleFees?.toString() || "",
      shippingCostSale: product.shippingCostSale?.toString() || "",
      condition: product.condition,
      region: product.region,
      status: product.status,
      notes: product.notes || "",
    })
    setEditingId(product.id)
    setShowForm(true)
  }, [])

  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault()
    const totalCost = Number(formData.purchasePrice) + Number(formData.shippingCost) + Number(formData.fees)
    let profit: number | undefined
    let salePrice = formData.salePrice ? Number(formData.salePrice) : undefined
    let saleFees = formData.saleFees ? Number(formData.saleFees) : 0
    let shippingCostSale = formData.shippingCostSale ? Number(formData.shippingCostSale) : 0
    if (salePrice) {
      profit = salePrice - totalCost - saleFees - shippingCostSale
    }
    const newProduct: Product = {
      id: editingId || crypto.randomUUID(),
      name: formData.name,
      model: formData.model,
      variant: formData.variant || undefined,
      capacity: formData.capacity || undefined,
      edition: formData.edition || undefined,
      platform: formData.platform as Platform,
      purchaseDate: formData.purchaseDate,
      purchasePrice: Number(formData.purchasePrice),
      shippingCost: Number(formData.shippingCost),
      fees: Number(formData.fees),
      totalCost,
      salePrice,
      saleDate: formData.saleDate || undefined,
      saleFees,
      shippingCostSale,
      profit,
      roi: profit && totalCost > 0 ? (profit / totalCost) * 100 : undefined,
      condition: formData.condition,
      region: formData.region,
      status: formData.status as Status,
      notes: formData.notes || undefined,
      createdAt: editingId ? products.find(p => p.id === editingId)?.createdAt || new Date().toISOString() : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    if (editingId) {
      saveProducts(products.map(p => (p.id === editingId ? newProduct : p)))
    } else {
      saveProducts([newProduct, ...products])
    }
    setShowForm(false)
    setEditingId(null)
    setFormData(emptyFormData)
  }, [editingId, formData, products, saveProducts])

  const handleDelete = useCallback((id: string) => {
    if (confirm("Eliminar esta operación?")) {
      saveProducts(products.filter(p => p.id !== id))
    }
  }, [products, saveProducts])

  const handleView = useCallback((product: Product) => {
    setFormData({
      name: product.name,
      model: product.model,
      variant: product.variant || "",
      capacity: product.capacity || "",
      edition: product.edition || "",
      platform: product.platform,
      purchaseDate: product.purchaseDate,
      purchasePrice: product.purchasePrice.toString(),
      shippingCost: product.shippingCost.toString(),
      fees: product.fees.toString(),
      salePrice: product.salePrice?.toString() || "",
      saleDate: product.saleDate || "",
      saleFees: product.saleFees?.toString() || "",
      shippingCostSale: product.shippingCostSale?.toString() || "",
      condition: product.condition,
      region: product.region,
      status: product.status,
      notes: product.notes || "",
    })
    setEditingId(product.id)
    setShowForm(true)
  }, [])

  const handleImport = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const imported = await importCSV(file)
      saveProducts([...imported, ...products])
      setImportFile(null)
      setShowImportDialog(false)
      e.target.value = ""
    } catch (err) {
      alert("Error importando: " + (err instanceof Error ? err.message : "Error desconocido"))
    }
  }, [products, saveProducts])

  const handleExport = useCallback(() => {
    exportCSV(products)
  }, [products])

  const filteredProducts = useMemo(() => {
    let result = [...products]
    if (search) {
      const q = search.toLowerCase()
      result = result.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.model.toLowerCase().includes(q) ||
        p.variant?.toLowerCase().includes(q) ||
        p.edition?.toLowerCase().includes(q)
      )
    }
    if (filterStatus) result = result.filter(p => p.status === filterStatus)
    if (filterPlatform) result = result.filter(p => p.platform === filterPlatform)
    if (filterModel) {
      const q = filterModel.toLowerCase()
      result = result.filter(p => p.model.toLowerCase().includes(q))
    }
    result.sort((a, b) => {
      const aVal = a[sortBy] as number | string | undefined
      const bVal = b[sortBy] as number | string | undefined
      if (aVal == null || bVal == null) return 0
      if (aVal < bVal) return sortDir === "asc" ? -1 : 1
      if (aVal > bVal) return sortDir === "asc" ? 1 : -1
      return 0
    })
    return result
  }, [products, search, filterStatus, filterPlatform, filterModel, sortBy, sortDir])

  const completedProducts = products.filter(p => p.status === "COMPLETED")
  const pendingProducts = products.filter(p => p.status === "PENDING")
  const pendingCount = pendingProducts.length
  const pendingValue = pendingProducts.reduce((sum, p) => sum + (p.purchasePrice + p.shippingCost + p.fees), 0)

  const tableRows = useMemo(() => {
    return filteredProducts.map(product => {
      const margin = product.profit && product.totalCost > 0
        ? (product.profit / product.totalCost) * 100
        : product.salePrice && product.totalCost > 0
        ? ((product.salePrice - product.totalCost - (product.saleFees || 0)) / product.totalCost) * 100
        : 0
      return (
        <TableRow key={product.id}>
          <TableCell className="text-sm text-muted-foreground">
            {new Date(product.purchaseDate).toLocaleDateString("es-ES")}
          </TableCell>
          <TableCell>
            <div>
              <p className="font-medium">{product.name}</p>
              <p className="text-sm text-muted-foreground">
                {product.model} {product.variant && `• ${product.variant}`}
                {product.capacity && `• ${product.capacity}`}
                {product.edition && `• ${product.edition}`}
              </p>
              <Badge variant="outline">{getConditionLabel(product.condition)}</Badge>
              <Badge variant="outline">{getRegionLabel(product.region)}</Badge>
            </div>
          </TableCell>
          <TableCell>
            <Badge variant="outline">{getPlatformLabel(product.platform)}</Badge>
          </TableCell>
          <TableCell className="text-right font-mono">{formatCurrency(product.totalCost)}</TableCell>
          <TableCell className="text-right font-mono">
            {product.salePrice ? formatCurrency(product.salePrice) : "-"}
          </TableCell>
          <TableCell className="text-right font-mono font-medium">
            {product.profit !== null && product.profit !== undefined
              ? formatCurrency(product.profit)
              : product.salePrice
              ? formatCurrency(product.salePrice - product.totalCost - (product.saleFees || 0))
              : "-"}
            {product.profit !== null && product.profit !== undefined && product.profit < 0 && " (Pérdida)"}
          </TableCell>
          <TableCell className="text-right font-mono">
            {product.profit !== null && product.profit !== undefined && product.totalCost > 0
              ? formatPercent((product.profit / product.totalCost) * 100)
              : product.salePrice && product.totalCost > 0
              ? formatPercent(((product.salePrice - product.totalCost - (product.saleFees || 0)) / product.totalCost) * 100)
              : "-"}
          </TableCell>
          <TableCell>{getStatusBadge(product.status)}</TableCell>
          <TableCell className="text-sm text-muted-foreground">
            {product.saleDate ? new Date(product.saleDate).toLocaleDateString("es-ES") : "-"}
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
  }, [filteredProducts, handleView, handleEdit, handleDelete])

  const stats = useMemo(() => computeProductStats(products), [products])

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Historial de Operaciones</h1>
          <p className="text-muted-foreground">Gestiona tus compras y ventas de retro</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExport}>
            <Download className="h-4 w-4 mr-2" />
            Exportar CSV
          </Button>
          <Button variant="outline" onClick={() => setShowImportDialog(true)}>
            <Upload className="h-4 w-4 mr-2" />
            Importar CSV
          </Button>
          <Button onClick={handleAdd}>
            <Plus className="h-4 w-4 mr-2" />
            Nueva operación
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <StatCard title="Total invertido" value={formatCurrency(stats.totalInvested)} icon={DollarSign} color="blue" />
        <StatCard title="Ventas realizadas" value={formatCurrency(stats.totalSales)} icon={TrendingUp} color="green" />
        <StatCard title="Beneficio neto" value={formatCurrency(stats.netProfit)} icon={stats.netProfit >= 0 ? TrendingUp : TrendingDown} color={stats.netProfit >= 0 ? "green" : "red"} />
        <StatCard title="ROI medio" value={stats.avgROI >= 0 ? `+${stats.avgROI.toFixed(1)}%` : `${stats.avgROI.toFixed(1)}%`} icon={BarChart2} color="purple" />
        <StatCard title="Operaciones" value={stats.count} icon={Package} color="blue" />
        <StatCard title="Completadas" value={completedProducts.length} icon={CheckCircle} color="green" />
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

        <TabsContent value="all">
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
                  <div>
                    <Label htmlFor="status">Estado</Label>
                    <Select value={filterStatus} onValueChange={setFilterStatus}>
                      <SelectTrigger id="status"><SelectValue placeholder="Todos" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">Todos</SelectItem>
                        {HISTORIAL_STATUSES.map((s) => (
                          <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="platform">Plataforma</Label>
                    <Select value={filterPlatform} onValueChange={setFilterPlatform}>
                      <SelectTrigger id="platform"><SelectValue placeholder="Todas" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">Todas</SelectItem>
                        {PLATFORMS.map((p) => (
                          <SelectItem key={p} value={p}>{getPlatformLabel(p)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="model">Modelo</Label>
                    <Input
                      id="model"
                      placeholder="Filtrar por modelo"
                      value={filterModel}
                      onChange={(e) => setFilterModel(e.target.value)}
                    />
                  </div>
                  <Button variant="outline" onClick={() => { setSearch(""); setFilterStatus(""); setFilterPlatform(""); setFilterModel(""); }}>
                    <X className="h-4 w-4 mr-2" />
                    Limpiar
                  </Button>
                </div>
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
                      <Package className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                      <p className="text-lg font-medium mb-2">Todavía no tienes operaciones registradas</p>
                      <p className="mb-4">Empieza añadiendo tu primera operación</p>
                      <Button onClick={() => { setFormData(emptyFormData); setEditingId(null); setShowForm(true); }}>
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
                        <TableHead>Fecha compra</TableHead>
                        <TableHead>Producto</TableHead>
                        <TableHead>Plataforma</TableHead>
                        <TableHead className="text-right">Coste total</TableHead>
                        <TableHead className="text-right">Precio venta</TableHead>
                        <TableHead className="text-right">Beneficio</TableHead>
                        <TableHead className="text-right">ROI</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead>Fecha venta</TableHead>
                        <TableHead className="text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {tableRows}
                    </TableBody>
                  </Table>
                </div>
              )}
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

function StatCard({ title, value, icon: Icon, color }: { title: string; value: string | number; icon: React.ComponentType<{ className?: string }>; color: string }) {
  const colors = {
    blue: "bg-blue-500/10 text-blue-600",
    green: "bg-green-500/10 text-green-600",
    red: "bg-red-500/10 text-red-600",
    purple: "bg-purple-500/10 text-purple-600",
    yellow: "bg-yellow-500/10 text-yellow-600",
    cyan: "bg-cyan-500/10 text-cyan-600",
  }
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold mt-1">{value}</p>
          </div>
          <div className={`p-3 rounded-lg ${colors[color as keyof typeof colors] || colors.blue}`}>
            <Icon className="h-6 w-6" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}