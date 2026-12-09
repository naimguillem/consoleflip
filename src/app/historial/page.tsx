"use client"

import * as React from "react"
import { useState, useCallback, useEffect, useMemo } from "react"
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
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { formatCurrency, formatPercent, centsToEuros } from "@/lib/calculations"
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
  Loader2,
  FileText,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"
import { productSchema, type ProductInput } from "@/lib/validations"

const PLATFORMS = [
  { value: "VINTED", label: "Vinted" },
  { value: "WALLAPOP", label: "Wallapop" },
  { value: "EBAY", label: "eBay" },
  { value: "FACEBOOK_MARKETPLACE", label: "Facebook Marketplace" },
  { value: "CASH_CONVERTERS", label: "Cash Converters" },
  { value: "GAME", label: "Game" },
  { value: "CEC", label: "CEC" },
  { value: "OTHER", label: "Otro" },
]

const CONDITIONS = [
  { value: "NEW", label: "Nuevo" },
  { value: "LIKE_NEW", label: "Como nuevo" },
  { value: "GOOD", label: "Bueno" },
  { value: "FAIR", label: "Regular" },
  { value: "POOR", label: "Malo" },
  { value: "FOR_PARTS", label: "Para piezas" },
]

const STATUSES = [
  { value: "IN_INVENTORY", label: "En Inventario" },
  { value: "LISTED", label: "En Venta" },
  { value: "SOLD", label: "Vendido" },
  { value: "RETURNED", label: "Devuelto" },
  { value: "LOST", label: "Perdido" },
]

type Tab = "all" | "completed" | "pending"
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
  originalDescription?: string
  region?: string
  createdAt: string
  updatedAt: string
}

function getPlatformLabel(p: string) {
  const found = PLATFORMS.find(pl => pl.value === p)
  return found?.label || p
}

function getConditionLabel(c: string) {
  const found = CONDITIONS.find(cd => cd.value === c)
  return found?.label || c
}

function getStatusLabel(s: string) {
  const found = STATUSES.find(st => st.value === s)
  return found?.label || s
}

function getStatusBadge(status: string) {
  const variants: Record<string, "default" | "success" | "warning" | "destructive" | "outline" | "secondary"> = {
    SOLD: "success",
    LISTED: "secondary",
    IN_INVENTORY: "default",
    RETURNED: "warning",
    LOST: "destructive",
  }
  return <Badge variant={variants[status] || "default"} className="text-xs">{getStatusLabel(status)}</Badge>
}

export default function HistorialPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<Tab>("all")
  const [search, setSearch] = useState("")
  const [filterStatus, setFilterStatus] = useState("")
  const [filterPlatform, setFilterPlatform] = useState("")
  const [filterModel, setFilterModel] = useState("")
  const [sortBy, setSortBy] = useState<keyof Product>("purchaseDate")
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formData, setFormData] = useState<Partial<Product>>({})
  const [showForm, setShowForm] = useState(false)
  const [showImportDialog, setShowImportDialog] = useState(false)
  const [importPreview, setImportPreview] = useState<any>(null)
  const [importId, setImportId] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)

  // Fetch products from API
  const fetchProducts = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (activeTab !== "all") params.set("isHistorical", activeTab === "completed" ? "true" : "false")
      const res = await fetch(`/api/historial?${params}`)
      if (!res.ok) throw new Error("Error al cargar historial")
      const data = await res.json()
      setProducts(data)
    } catch (err) {
      console.error("Error fetching products:", err)
    } finally {
      setLoading(false)
    }
  }, [activeTab])

  useEffect(() => {
    fetchProducts()
  }, [fetchProducts])

  const handleAdd = useCallback(() => {
    setFormData({
      name: "",
      model: "",
      variant: "",
      capacity: "",
      edition: "",
      condition: "GOOD",
      purchasePrice: 0,
      shippingCost: 0,
      repairCost: 0,
      accessoriesCost: 0,
      otherCosts: 0,
      purchasePlatform: "VINTED",
      purchaseDate: new Date().toISOString().split("T")[0],
      status: "IN_INVENTORY",
      salePrice: undefined,
      salePlatform: undefined,
      saleDate: undefined,
      saleFees: 0,
      notes: "",
      photos: [],
      lotId: undefined,
      isHistorical: true,
      costKnown: true,
      costEstimated: false,
    })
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
      condition: product.condition,
      purchasePrice: product.purchasePrice / 100,
      shippingCost: product.shippingCost / 100,
      repairCost: product.repairCost / 100,
      accessoriesCost: product.accessoriesCost / 100,
      otherCosts: product.otherCosts / 100,
      purchasePlatform: product.purchasePlatform,
      purchaseDate: product.purchaseDate.split("T")[0],
      status: product.status,
      salePrice: product.salePrice ? product.salePrice / 100 : undefined,
      salePlatform: product.salePlatform || undefined,
      saleDate: product.saleDate ? product.saleDate.split("T")[0] : undefined,
      saleFees: product.saleFees / 100,
      notes: product.notes || "",
      photos: product.photos,
      lotId: product.lotId || undefined,
      isHistorical: product.isHistorical,
      costKnown: product.costKnown,
      costEstimated: product.costEstimated,
    })
    setEditingId(product.id)
    setShowForm(true)
  }, [])

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const url = editingId ? `/api/historial/${editingId}` : "/api/historial"
      const method = editingId ? "PUT" : "POST"
      
      // Convert form data to cents
      const data = {
        ...formData,
        purchasePrice: Math.round(Number(formData.purchasePrice) * 100),
        shippingCost: Math.round(Number(formData.shippingCost) * 100),
        repairCost: Math.round(Number(formData.repairCost) * 100),
        accessoriesCost: Math.round(Number(formData.accessoriesCost) * 100),
        otherCosts: Math.round(Number(formData.otherCosts) * 100),
        salePrice: formData.salePrice ? Math.round(Number(formData.salePrice) * 100) : null,
        saleFees: Math.round(Number(formData.saleFees) * 100),
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })

      if (!res.ok) throw new Error("Error al guardar")
      
      setShowForm(false)
      setEditingId(null)
      fetchProducts()
    } catch (err) {
      alert("Error: " + (err instanceof Error ? err.message : "Error desconocido"))
    }
  }, [editingId, formData, fetchProducts])

  const handleDelete = useCallback(async (id: string) => {
    if (!confirm("¿Eliminar esta operación?")) return
    try {
      const res = await fetch(`/api/historial/${id}`, { method: "DELETE" })
      if (!res.ok) throw new Error("Error al eliminar")
      fetchProducts()
    } catch (err) {
      alert("Error: " + (err instanceof Error ? err.message : "Error desconocido"))
    }
  }, [fetchProducts])

  const handleImport = useCallback(async (file: File) => {
    setImporting(true)
    try {
      const formData = new FormData()
      formData.append("file", file)
      
      // Paso 1: Preview
      const previewRes = await fetch("/api/historial", {
        method: "PUT",
        body: formData,
      })
      const previewData = await previewRes.json()
      
      if (previewData.preview) {
        setImportPreview(previewData)
        setImportId(previewData.importId)
      }
    } catch (err) {
      alert("Error en vista previa: " + (err instanceof Error ? err.message : "Error desconocido"))
    } finally {
      setImporting(false)
    }
  }, [])

  const handleConfirmImport = useCallback(async () => {
    if (!importId) return
    setImporting(true)
    try {
      const formData = new FormData()
      formData.append("confirm", "true")
      formData.append("importId", importId)
      
      const res = await fetch("/api/historial", {
        method: "PUT",
        body: formData,
      })
      const data = await res.json()
      
      if (data.imported > 0) {
        setImportPreview(null)
        setImportId(null)
        setShowImportDialog(false)
        fetchProducts()
        alert(`Importadas ${data.imported} operaciones${data.errors > 0 ? ` (${data.errors} errores)` : ""}`)
      }
    } catch (err) {
      alert("Error al importar: " + (err instanceof Error ? err.message : "Error desconocido"))
    } finally {
      setImporting(false)
    }
  }, [importId, fetchProducts])

  const handleExport = useCallback(() => {
    // Convert products to CSV format
    const csvData = products.map(p => ({
      id: p.id,
      name: p.name,
      model: p.model,
      variant: p.variant || "",
      capacity: p.capacity || "",
      edition: p.edition || "",
      platform: p.purchasePlatform,
      purchaseDate: p.purchaseDate.split("T")[0],
      purchasePrice: centsToEuros(p.purchasePrice),
      shippingCost: centsToEuros(p.shippingCost),
      repairCost: centsToEuros(p.repairCost),
      accessoriesCost: centsToEuros(p.accessoriesCost),
      otherCosts: centsToEuros(p.otherCosts),
      totalCost: centsToEuros(p.totalCost),
      salePrice: p.salePrice ? centsToEuros(p.salePrice) : "",
      saleDate: p.saleDate ? p.saleDate.split("T")[0] : "",
      saleFees: centsToEuros(p.saleFees),
      profit: p.profit !== null && p.profit !== undefined ? centsToEuros(p.profit) : "",
      condition: p.condition,
      region: p.region || "",
      status: p.status,
      notes: p.notes || "",
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }))
    
    const headers = Object.keys(csvData[0] || {}).join(",")
    const rows = csvData.map(row => Object.values(row).map(v => `"${v}"`).join(",")).join("\n")
    const csv = headers + "\n" + rows
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const link = document.createElement("a")
    link.href = URL.createObjectURL(blob)
    link.download = `consoleflip-historial-${new Date().toISOString().split("T")[0]}.csv`
    link.click()
    URL.revokeObjectURL(link.href)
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
    if (filterPlatform) result = result.filter(p => p.purchasePlatform === filterPlatform)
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

  const completedProducts = products.filter(p => p.status === "SOLD" || p.status === "HISTORICAL_SALE")
  const pendingProducts = products.filter(p => p.status === "IN_INVENTORY" || p.status === "LISTED" || p.status === "PENDING_RECONCILIATION")
  const completedProductsFiltered = useMemo(() => 
    filteredProducts.filter(p => p.status === "SOLD" || p.status === "HISTORICAL_SALE"), [filteredProducts])
  const pendingProductsFiltered = useMemo(() => 
    filteredProducts.filter(p => p.status === "IN_INVENTORY" || p.status === "LISTED" || p.status === "PENDING_RECONCILIATION"), [filteredProducts])
  const pendingCount = pendingProducts.length
  const pendingValue = pendingProducts.reduce((sum, p) => sum + p.totalCost, 0)

  const tableRows = useMemo(() => {
    return filteredProducts.map(product => {
      const totalCost = product.totalCost
      const salePrice = product.salePrice
      const profit = product.profit
      const saleFees = product.saleFees
      
      const margin = profit !== null && profit !== undefined && totalCost > 0
        ? (profit / totalCost) * 100
        : salePrice && totalCost > 0
        ? ((salePrice - totalCost - saleFees) / totalCost) * 100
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
          <TableCell className="text-right font-mono">{formatCurrency(totalCost)}</TableCell>
          <TableCell className="text-right font-mono">
            {salePrice ? formatCurrency(salePrice) : "-"}
          </TableCell>
          <TableCell className="text-right font-mono font-medium">
            {profit !== null && profit !== undefined
              ? formatCurrency(profit)
              : salePrice
              ? formatCurrency(salePrice - totalCost - saleFees)
              : "-"}
            {profit !== null && profit !== undefined && profit < 0 && " (Pérdida)"}
          </TableCell>
          <TableCell className="text-right font-mono">
            {profit !== null && profit !== undefined && totalCost > 0
              ? formatPercent((profit / totalCost) * 100)
              : salePrice && totalCost > 0
              ? formatPercent(((salePrice - totalCost - saleFees) / totalCost) * 100)
              : "-"}
          </TableCell>
          <TableCell>{getStatusBadge(product.status)}</TableCell>
          <TableCell className="text-sm text-muted-foreground">
            {product.saleDate ? new Date(product.saleDate).toLocaleDateString("es-ES") : "-"}
          </TableCell>
          <TableCell className="text-right">
            <div className="flex items-center justify-end gap-2">
              <Button variant="ghost" size="icon" onClick={() => handleEdit(product)} title="Ver/Editar">
                <Eye className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => handleDelete(product.id)} title="Eliminar">
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          </TableCell>
        </TableRow>
      )
    })
  }, [filteredProducts, handleEdit, handleDelete])

  const stats = useMemo(() => {
    // Historical sales: HISTORICAL_SALE + legacy SOLD
    const historicalSales = products.filter(p => p.status === "HISTORICAL_SALE" || p.status === "SOLD")
    // Historical purchases
    const historicalPurchases = products.filter(p => p.status === "HISTORICAL_PURCHASE")
    // Current stock (physical items)
    const currentStock = products.filter(p => p.status === "IN_INVENTORY" || p.status === "LISTED")
    
    const totalInvested = [...historicalPurchases, ...currentStock].reduce((sum, p) => sum + p.totalCost, 0)
    const totalSales = products.filter(p => p.status === "SOLD").reduce((sum, p) => sum + (p.salePrice || 0), 0)
    const netProfit = products.filter(p => p.status === "SOLD").reduce((sum, p) => sum + (p.profit || 0), 0)
    const rois = products.filter(p => p.status === "SOLD" && p.profit !== undefined && p.totalCost > 0).map(p => (p.profit! / p.totalCost) * 100)
    const avgROI = rois.length > 0 ? rois.reduce((a, b) => a + b, 0) / rois.length : 0
    return { count: products.length, totalInvested, totalSales, netProfit, avgROI }
  }, [products])

  if (loading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Historial de Operaciones</h1>
            <p className="text-muted-foreground">Gestiona tus compras y ventas de retro</p>
          </div>
          <div className="flex gap-2">
            <Button disabled><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Cargando...</Button>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-4">
          {[1,2,3,4].map(i => (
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
          <h1 className="text-3xl font-bold tracking-tight">Historial de Operaciones</h1>
          <p className="text-muted-foreground">Gestiona tus compras y ventas de retro</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExport} disabled={products.length === 0}>
            <Download className="h-4 w-4 mr-2" />
            Exportar CSV
          </Button>
          <Button variant="outline" onClick={() => setShowImportDialog(true)}>
            <Upload className="h-4 w-4 mr-2" />
            Importar CSV/Excel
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
        <StatCard title="Vendidas" value={completedProducts.length} icon={CheckCircle} color="green" />
        <StatCard title="En stock" value={pendingCount} icon={AlertTriangle} color="yellow" />
        <StatCard title="Valor en stock" value={formatCurrency(pendingValue)} icon={CheckCircle} color="cyan" />
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v: string) => setActiveTab(v as Tab)} className="space-y-4">
        <TabsList>
          <TabsTrigger value="all">Todas ({products.length})</TabsTrigger>
          <TabsTrigger value="completed">Histórico vendidas ({completedProducts.length})</TabsTrigger>
          <TabsTrigger value="pending">Stock actual ({pendingProducts.length})</TabsTrigger>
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
                        {STATUSES.map((s) => (
                          <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="platform">Plataforma compra</Label>
                    <Select value={filterPlatform} onValueChange={setFilterPlatform}>
                      <SelectTrigger id="platform"><SelectValue placeholder="Todas" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">Todas</SelectItem>
                        {PLATFORMS.map((p) => (
                          <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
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
                      <Button onClick={handleAdd}>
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
            <CardContent>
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
                    {completedProductsFiltered.map(product => {
                      const totalCost = product.totalCost
                      const salePrice = product.salePrice
                      const profit = product.profit
                      const saleFees = product.saleFees
                      
                      const margin = profit !== null && profit !== undefined && totalCost > 0
                        ? (profit / totalCost) * 100
                        : salePrice && totalCost > 0
                        ? ((salePrice - totalCost - saleFees) / totalCost) * 100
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
                          <TableCell className="text-right font-mono">{formatCurrency(totalCost)}</TableCell>
                          <TableCell className="text-right font-mono">
                            {salePrice ? formatCurrency(salePrice) : "-"}
                          </TableCell>
                          <TableCell className="text-right font-mono font-medium">
                            {profit !== null && profit !== undefined
                              ? formatCurrency(profit)
                              : salePrice
                              ? formatCurrency(salePrice - totalCost - saleFees)
                              : "-"}
                            {profit !== null && profit !== undefined && profit < 0 && " (Pérdida)"}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {profit !== null && profit !== undefined && totalCost > 0
                              ? formatPercent((profit / totalCost) * 100)
                              : salePrice && totalCost > 0
                              ? formatPercent(((salePrice - totalCost - saleFees) / totalCost) * 100)
                              : "-"}
                          </TableCell>
                          <TableCell>{getStatusBadge(product.status)}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {product.saleDate ? new Date(product.saleDate).toLocaleDateString("es-ES") : "-"}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button variant="ghost" size="icon" onClick={() => handleEdit(product)}>
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => handleDelete(product.id)}>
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
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pending">
          <Card>
            <CardContent>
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
                    {pendingProductsFiltered.map(product => {
                      const totalCost = product.totalCost
                      const salePrice = product.salePrice
                      const profit = product.profit
                      const saleFees = product.saleFees
                      
                      const margin = profit !== null && profit !== undefined && totalCost > 0
                        ? (profit / totalCost) * 100
                        : salePrice && totalCost > 0
                        ? ((salePrice - totalCost - saleFees) / totalCost) * 100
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
                          <TableCell className="text-right font-mono">{formatCurrency(totalCost)}</TableCell>
                          <TableCell className="text-right font-mono">
                            {salePrice ? formatCurrency(salePrice) : "-"}
                          </TableCell>
                          <TableCell className="text-right font-mono font-medium">
                            {profit !== null && profit !== undefined
                              ? formatCurrency(profit)
                              : salePrice
                              ? formatCurrency(salePrice - totalCost - saleFees)
                              : "-"}
                            {profit !== null && profit !== undefined && profit < 0 && " (Pérdida)"}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {profit !== null && profit !== undefined && totalCost > 0
                              ? formatPercent((profit / totalCost) * 100)
                              : salePrice && totalCost > 0
                              ? formatPercent(((salePrice - totalCost - saleFees) / totalCost) * 100)
                              : "-"}
                          </TableCell>
                          <TableCell>{getStatusBadge(product.status)}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {product.saleDate ? new Date(product.saleDate).toLocaleDateString("es-ES") : "-"}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button variant="ghost" size="icon" onClick={() => handleEdit(product)}>
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => handleDelete(product.id)}>
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    )}
                  </TableBody>
                </Table>
              </div>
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

// Skeleton component
function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse bg-muted rounded", className)} />
}