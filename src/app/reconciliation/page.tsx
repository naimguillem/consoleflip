"use client"

import * as React from "react"
import { useState, useEffect, useCallback, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger, DialogFooter } from "@/components/ui/dialog"
import { formatCurrency, centsToEuros } from "@/lib/calculations"
import { cn } from "@/lib/utils"
import {
  Plus,
  Search,
  Filter,
  X,
  Edit,
  Check,
  X as XIcon,
  Package,
  AlertCircle,
  CheckCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Eye,
  RotateCcw,
  ArrowRight,
  Package2,
  GripVertical,
} from "lucide-react"

type ReconciliationItem = {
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
  lotDetection?: {
    confidence: number
    confidenceLevel: 'ALTA' | 'MEDIA' | 'BAJA' | 'NINGUNA'
    matchedRules: string[]
    suggested: boolean
    confirmed?: boolean
    rejected?: boolean
  }
  createdAt: string
  updatedAt: string
}

type Tab = "suggested" | "confirmed" | "rejected" | "pending_stock" | "all"

function getStatusBadge(status: string) {
  const variants: Record<string, "default" | "success" | "warning" | "destructive" | "outline" | "secondary"> = {
    IN_INVENTORY: "default",
    LISTED: "secondary",
    SOLD: "success",
    RETURNED: "warning",
    LOST: "destructive",
    HISTORICAL_PURCHASE: "outline",
    HISTORICAL_SALE: "success",
    PENDING_RECONCILIATION: "warning",
  }
  const labels: Record<string, string> = {
    IN_INVENTORY: "En Stock",
    LISTED: "En Venta",
    SOLD: "Vendido",
    RETURNED: "Devuelto",
    LOST: "Perdido",
    HISTORICAL_PURCHASE: "Compra Histórica",
    HISTORICAL_SALE: "Venta Histórica",
    PENDING_RECONCILIATION: "Pendiente",
  }
  return <Badge variant={variants[status] || "default"} className="text-xs">{labels[status] || status}</Badge>
}

function getConfidenceBadge(level: 'ALTA' | 'MEDIA' | 'BAJA' | 'NINGUNA') {
  const variants: Record<string, "default" | "success" | "warning" | "destructive" | "outline" | "secondary"> = {
    ALTA: "success",
    MEDIA: "warning",
    BAJA: "destructive",
    NINGUNA: "default",
  }
  return <Badge variant={variants[level] || "default"} className="text-xs">{level}</Badge>
}

function getPlatformLabel(p: string) {
  const labels: Record<string, string> = { VINTED: "Vinted", WALLAPOP: "Wallapop", EBAY: "eBay", FACEBOOK_MARKETPLACE: "Facebook", CASH_CONVERTERS: "Cash Converters", GAME: "Game", CEC: "CEC", OTHER: "Otro" }
  return labels[p] || p
}

export default function ReconciliationPage() {
  const [items, setItems] = useState<ReconciliationItem[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<Tab>("suggested")
  const [search, setSearch] = useState("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<any>({})
  const [showForm, setShowForm] = useState(false)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [createForm, setCreateForm] = useState({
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
    salePrice: "",
    salePlatform: "",
    saleDate: "",
    saleFees: 0,
    costKnown: true,
    costEstimated: false,
    originalDescription: "",
  })

  const fetchItems = useCallback(async (tab: Tab) => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (tab === "suggested") params.set("status", "suggested")
      else if (tab === "confirmed") params.set("status", "confirmed")
      else if (tab === "rejected") params.set("status", "rejected")
      else if (tab === "pending_stock") params.set("type", "stock")
      else params.set("type", "all")
      
      const res = await fetch(`/api/reconciliation?${params}`)
      if (!res.ok) throw new Error("Error al cargar")
      const data = await res.json()
      setItems(data)
    } catch (err) {
      console.error("Error fetching items:", err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchItems(activeTab)
  }, [activeTab, fetchItems])

  const handleConfirmLot = async (id: string) => {
    try {
      const res = await fetch("/api/reconciliation", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: id, action: "confirm_lot" }),
      })
      if (!res.ok) throw new Error("Error al confirmar")
      fetchItems(activeTab)
    } catch (err) {
      alert("Error: " + (err instanceof Error ? err.message : "Error desconocido"))
    }
  }

  const handleRejectLot = async (id: string) => {
    try {
      const res = await fetch("/api/reconciliation", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: id, action: "reject_lot" }),
      })
      if (!res.ok) throw new Error("Error al rechazar")
      fetchItems(activeTab)
    } catch (err) {
      alert("Error: " + (err instanceof Error ? err.message : "Error desconocido"))
    }
  }

  const handleMoveToStock = async (id: string, data: any) => {
    try {
      const res = await fetch("/api/reconciliation", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: id, action: "move_to_stock", stockData: data }),
      })
      if (!res.ok) throw new Error("Error al mover a stock")
      setShowForm(false)
      setEditingId(null)
      fetchItems(activeTab)
    } catch (err) {
      alert("Error: " + (err instanceof Error ? err.message : "Error desconocido"))
    }
  }

  const handleCreateManual = async (data: any) => {
    try {
      const res = await fetch("/api/reconciliation", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: "", action: "create_manual", stockData: data }),
      })
      if (!res.ok) throw new Error("Error al crear")
      setShowCreateForm(false)
      fetchItems(activeTab)
    } catch (err) {
      alert("Error: " + (err instanceof Error ? err.message : "Error desconocido"))
    }
  }

  const handleEdit = (item: ReconciliationItem) => {
    setEditForm({
      name: item.name,
      model: item.model,
      variant: item.variant || "",
      capacity: item.capacity || "",
      edition: item.edition || "",
      condition: item.condition,
      purchasePrice: item.purchasePrice / 100,
      shippingCost: item.shippingCost / 100,
      repairCost: item.repairCost / 100,
      accessoriesCost: item.accessoriesCost / 100,
      otherCosts: item.otherCosts / 100,
      purchasePlatform: item.purchasePlatform,
      purchaseDate: item.purchaseDate.split("T")[0],
      salePrice: item.salePrice ? item.salePrice / 100 : "",
      salePlatform: item.salePlatform || "",
      saleDate: item.saleDate ? item.saleDate.split("T")[0] : "",
      saleFees: item.saleFees / 100,
      costKnown: item.costKnown,
      costEstimated: item.costEstimated,
      originalDescription: item.originalDescription || "",
    })
    setEditingId(item.id)
    setShowForm(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingId) return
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
    await handleMoveToStock(editingId, data)
  }

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const data = {
      ...createForm,
      purchasePrice: Math.round(Number(createForm.purchasePrice) * 100),
      shippingCost: Math.round(Number(createForm.shippingCost) * 100),
      repairCost: Math.round(Number(createForm.repairCost) * 100),
      accessoriesCost: Math.round(Number(createForm.accessoriesCost) * 100),
      otherCosts: Math.round(Number(createForm.otherCosts) * 100),
      salePrice: createForm.salePrice ? Math.round(Number(createForm.salePrice) * 100) : null,
      saleFees: Math.round(Number(createForm.saleFees) * 100),
    }
    await handleCreateManual(data)
  }

  const filteredItems = useMemo(() => {
    if (!search) return items
    const q = search.toLowerCase()
    return items.filter(item =>
      item.name.toLowerCase().includes(q) ||
      item.model.toLowerCase().includes(q) ||
      item.variant?.toLowerCase().includes(q) ||
      item.edition?.toLowerCase().includes(q)
    )
  }, [items, search])

  if (loading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Reconciliación de Stock</h1>
            <p className="text-muted-foreground">Gestiona lotes detectados y reconstruye tu inventario real</p>
          </div>
          <Button disabled><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Cargando...</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reconciliación de Stock</h1>
          <p className="text-muted-foreground">Gestiona lotes detectados y reconstruye tu inventario real</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => { setCreateForm({ name: "", model: "", variant: "", capacity: "", edition: "", condition: "GOOD", purchasePrice: 0, shippingCost: 0, repairCost: 0, accessoriesCost: 0, otherCosts: 0, purchasePlatform: "VINTED", purchaseDate: new Date().toISOString().split("T")[0], salePrice: "", salePlatform: "", saleDate: "", saleFees: 0, costKnown: true, costEstimated: false, originalDescription: "" }); setShowCreateForm(true); }}>
            <Plus className="h-4 w-4 mr-2" />
            Añadir manual
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <StatCard title="Lotes sugeridos" value={items.filter(i => i.lotDetection?.suggested && !i.lotDetection?.confirmed && !i.lotDetection?.rejected).length} icon={AlertCircle} color="yellow" />
        <StatCard title="Lotes confirmados" value={items.filter(i => i.lotDetection?.confirmed).length} icon={CheckCircle} color="green" />
        <StatCard title="Lotes rechazados" value={items.filter(i => i.lotDetection?.rejected).length} icon={XIcon} color="red" />
        <StatCard title="Pendientes stock" value={items.filter(i => i.status === 'PENDING_RECONCILIATION').length} icon={Package2} color="blue" />
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v: string) => { setActiveTab(v as Tab); fetchItems(v as Tab); }} className="space-y-4">
        <TabsList>
          <TabsTrigger value="suggested">Sugeridos ({items.filter(i => i.lotDetection?.suggested && !i.lotDetection?.confirmed && !i.lotDetection?.rejected).length})</TabsTrigger>
          <TabsTrigger value="confirmed">Confirmados ({items.filter(i => i.lotDetection?.confirmed).length})</TabsTrigger>
          <TabsTrigger value="rejected">Rechazados ({items.filter(i => i.lotDetection?.rejected).length})</TabsTrigger>
          <TabsTrigger value="pending_stock">Pendientes stock ({items.filter(i => i.status === 'PENDING_RECONCILIATION').length})</TabsTrigger>
          <TabsTrigger value="all">Todos ({items.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="suggested" className="mt-4">
          <ReconciliationTable 
            items={filteredItems.filter(i => i.lotDetection?.suggested && !i.lotDetection?.confirmed && !i.lotDetection?.rejected)}
            onConfirm={handleConfirmLot}
            onReject={handleRejectLot}
            onMoveToStock={handleMoveToStock}
            onEdit={handleEdit}
            showActions={true}
          />
        </TabsContent>

        <TabsContent value="confirmed" className="mt-4">
          <ReconciliationTable 
            items={filteredItems.filter(i => i.lotDetection?.confirmed)}
            onConfirm={() => {}}
            onReject={handleRejectLot}
            onMoveToStock={handleMoveToStock}
            onEdit={handleEdit}
            showActions={false}
          />
        </TabsContent>

        <TabsContent value="rejected" className="mt-4">
          <ReconciliationTable 
            items={filteredItems.filter(i => i.lotDetection?.rejected)}
            onConfirm={handleConfirmLot}
            onReject={() => {}}
            onMoveToStock={handleMoveToStock}
            onEdit={handleEdit}
            showActions={false}
          />
        </TabsContent>

        <TabsContent value="pending_stock" className="mt-4">
          <ReconciliationTable 
            items={filteredItems.filter(i => i.status === 'PENDING_RECONCILIATION')}
            onConfirm={() => {}}
            onReject={() => {}}
            onMoveToStock={handleMoveToStock}
            onEdit={handleEdit}
            showActions={true}
          />
        </TabsContent>

        <TabsContent value="all" className="mt-4">
          <ReconciliationTable 
            items={filteredItems}
            onConfirm={handleConfirmLot}
            onReject={handleRejectLot}
            onMoveToStock={handleMoveToStock}
            onEdit={handleEdit}
            showActions={true}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function ReconciliationTable({ 
  items, 
  onConfirm, 
  onReject, 
  onMoveToStock, 
  onEdit,
  showActions,
}: { 
  items: ReconciliationItem[]
  onConfirm: (id: string) => void
  onReject: (id: string) => void
  onMoveToStock: (id: string, data: any) => void
  onEdit: (item: ReconciliationItem) => void
  showActions: boolean
}) {
  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6 text-center py-8">
          <Package className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
          <p className="text-lg font-medium mb-2">No hay elementos</p>
          <p className="text-sm text-muted-foreground">No hay elementos que coincidan con los filtros</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left p-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Producto</th>
                <th className="text-left p-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Plataforma</th>
                <th className="text-right p-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Coste</th>
                <th className="text-center p-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Lote</th>
                <th className="text-center p-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Estado</th>
                <th className="text-right p-4 font-medium text-muted-foreground text-xs uppercase tracking-wider">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-border/50 hover:bg-muted/50">
                  <td className="p-4">
                    <div>
                      <p className="font-medium">{item.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {item.model} {item.variant && `• ${item.variant}`}
                        {item.capacity && `• ${item.capacity}`}
                        {item.edition && `• ${item.edition}`}
                      </p>
                      <Badge variant="outline" className="mt-1 text-xs">{item.condition}</Badge>
                      {item.originalDescription && (
                        <p className="text-xs text-muted-foreground mt-1 truncate max-w-xs" title={item.originalDescription}>
                          Original: {item.originalDescription}
                        </p>
                      )}
                    </div>
                  </td>
                  <td className="p-4">
                    <Badge variant="outline">{getPlatformLabel(item.purchasePlatform)}</Badge>
                  </td>
                  <td className="p-4 text-right font-mono">{item.totalCost.toLocaleString('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 })}</td>
                  <td className="p-4 text-center">
                    {item.lotDetection && (
                      <div className="flex flex-col items-center gap-1">
                        {getConfidenceBadge(item.lotDetection.confidenceLevel)}
                        <span className="text-xs text-muted-foreground">
                          {item.lotDetection.matchedRules.join(', ')}
                        </span>
                        {item.lotDetection.confirmed && <span title="Confirmado"><CheckCircle className="h-4 w-4 text-green-500" /></span>}
                        {item.lotDetection.rejected && <span title="Rechazado"><XIcon className="h-4 w-4 text-red-500" /></span>}
                      </div>
                    )}
                    {!item.lotDetection && <span className="text-xs text-muted-foreground">—</span>}
                  </td>
                  <td className="p-4 text-center">{getStatusBadge(item.status)}</td>
                  <td className="p-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button variant="ghost" size="icon" onClick={() => onEdit(item)} title="Ver/Editar">
                        <Eye className="h-4 w-4" />
                      </Button>
                      <>
                        {showActions && item.lotDetection?.suggested && !item.lotDetection?.confirmed && !item.lotDetection?.rejected && (
                          <>
                            <Button variant="ghost" size="icon" onClick={() => onConfirm(item.id)} title="Confirmar lote" className="text-green-600 hover:text-green-600">
                              <CheckCircle className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => onReject(item.id)} title="Rechazar lote" className="text-red-600 hover:text-red-600">
                              <XIcon className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                        {showActions && (item.status === 'HISTORICAL_PURCHASE' || item.status === 'HISTORICAL_SALE' || item.status === 'PENDING_RECONCILIATION') && (
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            onClick={() => onMoveToStock(item.id, {
                              name: item.name,
                              model: item.model,
                              variant: item.variant,
                              capacity: item.capacity,
                              edition: item.edition,
                              condition: item.condition,
                              purchasePrice: item.purchasePrice / 100,
                              shippingCost: item.shippingCost / 100,
                              repairCost: item.repairCost / 100,
                              accessoriesCost: item.accessoriesCost / 100,
                              otherCosts: item.otherCosts / 100,
                              purchasePlatform: item.purchasePlatform,
                              purchaseDate: item.purchaseDate.split("T")[0],
                              costKnown: item.costKnown,
                              costEstimated: item.costEstimated,
                              originalDescription: item.originalDescription,
                            })}
                            title="Mover a stock actual"
                          >
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                        )}
                      </>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}

function StatCard({ title, value, icon: Icon, color }: { title: string; value: number; icon: React.ComponentType<{ className?: string }>; color: string }) {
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