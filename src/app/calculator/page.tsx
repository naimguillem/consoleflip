'use client'

import * as React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import {
  calculateAllMetrics,
  calculatePlatformFee,
  getDefaultPlatformFee,
  PurchaseCosts,
  formatCurrency,
  formatPercent,
} from '@/lib/calculations'
import {
  Calculator,
  TrendingUp,
  TrendingDown,
  Target,
  Percent,
  DollarSign,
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

const PLATFORM_FEES: Record<string, number> = {
  VINTED: 5,
  WALLAPOP: 0,
  EBAY: 13,
  FACEBOOK_MARKETPLACE: 5,
  CASH_CONVERTERS: 0,
  GAME: 0,
  CEC: 0,
  OTHER: 10,
}

export default function CalculatorPage() {
  const [formData, setFormData] = React.useState({
    name: '',
    model: '',
    variant: '',
    capacity: '',
    edition: '',
    condition: 'GOOD' as const,
    purchasePrice: 0,
    shippingCost: 0,
    repairCost: 0,
    accessoriesCost: 0,
    otherCosts: 0,
    saleFees: 0,
    estimatedSalePrice: 0,
    targetProfit: 30,
    platform: 'VINTED' as const,
    customFeePercent: '',
  })

  const handleChange = (field: string, value: string | number) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handlePlatformChange = (platform: string) => {
    const defaultFee = getDefaultPlatformFee(platform)
    setFormData((prev) => ({
      ...prev,
      platform: platform as typeof formData.platform,
      saleFees: prev.saleFees === PLATFORM_FEES[prev.platform] ? defaultFee : prev.saleFees,
    }))
  }

  const purchaseCosts: PurchaseCosts = {
    purchasePrice: formData.purchasePrice,
    shippingCost: formData.shippingCost,
    repairCost: formData.repairCost,
    accessoriesCost: formData.accessoriesCost,
    otherCosts: formData.otherCosts,
  }

  const totalCost = purchaseCosts.purchasePrice + purchaseCosts.shippingCost + purchaseCosts.repairCost + purchaseCosts.accessoriesCost + purchaseCosts.otherCosts

  // Auto-calculate when key fields change (using a memoized approach)
  const shouldAutoCalculate = formData.estimatedSalePrice > 0 && totalCost > 0
  const saleFees = formData.saleFees || calculatePlatformFee(formData.platform, formData.estimatedSalePrice)
  const metrics = shouldAutoCalculate
    ? calculateAllMetrics(purchaseCosts, formData.estimatedSalePrice, saleFees, formData.targetProfit)
    : null

  const isProfitable = metrics && metrics.netProfit > 0
  const meetsTarget = metrics && metrics.netProfit >= formData.targetProfit

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Calculadora de Rentabilidad</h1>
          <p className="text-muted-foreground">Analiza cualquier compra antes de realizarla</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        {/* Form */}
        <Card>
          <CardHeader>
            <CardTitle>Datos de la Operación</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Product Info */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Información del Producto</h3>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="name">Nombre *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => handleChange('name', e.target.value)}
                    placeholder="Ej: Nintendo Switch OLED"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="model">Modelo *</Label>
                  <Input
                    id="model"
                    value={formData.model}
                    onChange={(e) => handleChange('model', e.target.value)}
                    placeholder="Ej: Switch"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="variant">Variante</Label>
                  <Input
                    id="variant"
                    value={formData.variant}
                    onChange={(e) => handleChange('variant', e.target.value)}
                    placeholder="Ej: OLED, Lite, Standard"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="capacity">Capacidad</Label>
                  <Input
                    id="capacity"
                    value={formData.capacity}
                    onChange={(e) => handleChange('capacity', e.target.value)}
                    placeholder="Ej: 64GB, 1TB"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edition">Edición</Label>
                  <Input
                    id="edition"
                    value={formData.edition}
                    onChange={(e) => handleChange('edition', e.target.value)}
                    placeholder="Ej: Limited Edition"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="condition">Estado *</Label>
                  <Select value={formData.condition} onValueChange={(v) => handleChange('condition', v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecciona estado" />
                    </SelectTrigger>
                    <SelectContent>
                      {CONDITIONS.map((c) => (
                        <SelectItem key={c.value} value={c.value}>
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="platform">Plataforma de Venta</Label>
                  <Select value={formData.platform} onValueChange={handlePlatformChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecciona plataforma" />
                    </SelectTrigger>
                    <SelectContent>
                      {PLATFORMS.map((p) => (
                        <SelectItem key={p.value} value={p.value}>
                          {p.label} {PLATFORM_FEES[p.value] > 0 && `(${PLATFORM_FEES[p.value]}%)`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <Separator />

            {/* Purchase Costs */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Costes de Compra
              </h3>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="purchasePrice">Precio de Compra *</Label>
                  <Input
                    id="purchasePrice"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.purchasePrice}
                    onChange={(e) => handleChange('purchasePrice', parseFloat(e.target.value) || 0)}
                    placeholder="0.00"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="shippingCost">Gastos de Envío</Label>
                  <Input
                    id="shippingCost"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.shippingCost}
                    onChange={(e) => handleChange('shippingCost', parseFloat(e.target.value) || 0)}
                    placeholder="0.00"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="repairCost">Coste Reparación</Label>
                  <Input
                    id="repairCost"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.repairCost}
                    onChange={(e) => handleChange('repairCost', parseFloat(e.target.value) || 0)}
                    placeholder="0.00"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="accessoriesCost">Accesorios/Piezas</Label>
                  <Input
                    id="accessoriesCost"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.accessoriesCost}
                    onChange={(e) => handleChange('accessoriesCost', parseFloat(e.target.value) || 0)}
                    placeholder="0.00"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="otherCosts">Otros Gastos</Label>
                  <Input
                    id="otherCosts"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.otherCosts}
                    onChange={(e) => handleChange('otherCosts', parseFloat(e.target.value) || 0)}
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div className="bg-muted/50 p-4 rounded-lg">
                <div className="flex justify-between text-lg font-semibold">
                  <span>Coste Total Estimado</span>
                  <span>{formatCurrency(totalCost)}</span>
                </div>
              </div>
            </div>

            <Separator />

            {/* Sale Info */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Información de Venta
              </h3>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="estimatedSalePrice">Precio Reventa Estimado *</Label>
                  <Input
                    id="estimatedSalePrice"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.estimatedSalePrice}
                    onChange={(e) => handleChange('estimatedSalePrice', parseFloat(e.target.value) || 0)}
                    placeholder="0.00"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="saleFees">Comisión de Venta (%)</Label>
                  <Input
                    id="saleFees"
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={formData.saleFees}
                    onChange={(e) => handleChange('saleFees', parseFloat(e.target.value) || 0)}
                    placeholder="Auto según plataforma"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="targetProfit">Beneficio Mínimo Deseado (€)</Label>
                  <Input
                    id="targetProfit"
                    type="number"
                    step="1"
                    min="0"
                    value={formData.targetProfit}
                    onChange={(e) => handleChange('targetProfit', parseFloat(e.target.value) || 0)}
                    placeholder="30"
                  />
                </div>
              </div>
            </div>

            <div className="text-center text-sm text-muted-foreground py-4">
              <Calculator className="h-4 w-4 mx-auto mb-2 text-primary" />
              <p>Los resultados se calculan automáticamente al completar los campos</p>
            </div>
          </CardContent>
        </Card>

        {/* Results */}
        <Card>
          <CardHeader>
            <CardTitle>Resultados</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {metrics ? (
              <>
                {/* Main Metrics */}
                <div className="space-y-4">
                  <div className={cn(
                    'p-4 rounded-lg border text-center',
                    isProfitable ? 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800' : 'bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800'
                  )}>
                    <div className="flex items-center justify-center gap-2 mb-2">
                      {isProfitable ? (
                        <CheckCircle className="h-5 w-5 text-green-600" />
                      ) : (
                        <AlertTriangle className="h-5 w-5 text-red-600" />
                      )}
                      <span className="text-lg font-semibold">
                        {isProfitable ? 'Operación Rentable' : 'Operación NO Rentable'}
                      </span>
                    </div>
                    <div className="text-3xl font-bold">
                      {formatCurrency(metrics.netProfit)}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      Beneficio Neto Estimado
                    </div>
                  </div>

                  <div className="grid gap-4 grid-cols-2">
                    <MetricCard
                      title="Margen"
                      value={formatPercent(metrics.margin)}
                      icon={Percent}
                      iconColor={metrics.margin >= 20 ? 'text-green-500' : 'text-yellow-500'}
                    />
                    <MetricCard
                      title="ROI"
                      value={formatPercent(metrics.roi)}
                      icon={TrendingUp}
                      iconColor={metrics.roi >= 30 ? 'text-green-500' : 'text-yellow-500'}
                    />
                    <MetricCard
                      title="Coste Total"
                      value={formatCurrency(metrics.totalCost)}
                      icon={DollarSign}
                      iconColor="text-blue-500"
                    />
                    <MetricCard
                      title="Precio Equilibrio"
                      value={formatCurrency(metrics.breakEvenPrice)}
                      icon={Target}
                      iconColor="text-orange-500"
                    />
                  </div>
                </div>

                <Separator />

                {/* Key Prices */}
                <div className="space-y-4">
                  <h4 className="font-medium">Precios Clave</h4>
                  <div className="grid gap-3 grid-cols-2">
                    <PriceBox
                      label="Máx. Compra (objetivo)"
                      value={formatCurrency(metrics.maxPurchasePriceForTargetProfit(formData.targetProfit))}
                      description={`Para ganar ${formatCurrency(formData.targetProfit)}`}
                    />
                    <PriceBox
                      label="Mín. Venta (no perder)"
                      value={formatCurrency(metrics.minSalePriceForNoLoss)}
                      description="Punto de equilibrio"
                    />
                  </div>
                </div>

                <Separator />

                {/* Scenarios */}
                <div className="space-y-4">
                  <h4 className="font-medium">Escenarios de Beneficio</h4>
                  <div className="grid gap-3 grid-cols-3">
                    <ScenarioCard
                      title="Optimista"
                      value={formatCurrency(metrics.scenarios.optimistic)}
                      color="green"
                      icon={TrendingUp}
                    />
                    <ScenarioCard
                      title="Realista"
                      value={formatCurrency(metrics.scenarios.realistic)}
                      color="blue"
                      icon={Target}
                    />
                    <ScenarioCard
                      title="Conservador"
                      value={formatCurrency(metrics.scenarios.conservative)}
                      color="orange"
                      icon={TrendingDown}
                    />
                  </div>
                </div>

                <Separator />

                {/* Target Profit Analysis */}
                <div className="space-y-4">
                  <h4 className="font-medium">Análisis de Objetivo</h4>
                  <div className="p-4 rounded-lg border bg-muted/50">
                    <div className="flex items-center gap-3">
                      {meetsTarget ? (
                        <CheckCircle className="h-5 w-5 text-green-500" />
                      ) : (
                        <AlertTriangle className="h-5 w-5 text-yellow-500" />
                      )}
                      <div>
                        <p className="font-medium">
                          {meetsTarget
                            ? `✓ Superas el objetivo de ${formatCurrency(formData.targetProfit)}`
                            : `✗ No alcanzas el objetivo de ${formatCurrency(formData.targetProfit)}`}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Te faltan {formatCurrency(Math.max(0, formData.targetProfit - (metrics?.netProfit || 0)))} para alcanzar tu objetivo
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

              </>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <Calculator className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Introduce los datos para ver los resultados</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function MetricCard({
  title,
  value,
  icon: Icon,
  iconColor,
}: {
  title: string
  value: string
  icon: React.ComponentType<{ className?: string }>
  iconColor: string
}) {
  return (
    <div className="p-4 rounded-lg border bg-muted/50">
      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
        <Icon className={cn("h-4 w-4", iconColor)} />
        <span>{title}</span>
      </div>
      <div className="text-lg font-bold">{value}</div>
    </div>
  )
}

function PriceBox({
  label,
  value,
  description,
}: {
  label: string
  value: string
  description: string
}) {
  return (
    <div className="p-4 rounded-lg border bg-muted/50">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-xl font-bold">{value}</p>
      <p className="text-xs text-muted-foreground">{description}</p>
    </div>
  )
}

function ScenarioCard({
  title,
  value,
  color,
  icon: Icon,
}: {
  title: string
  value: string
  color: 'green' | 'blue' | 'orange'
  icon: React.ComponentType<{ className?: string }>
}) {
  const colors = {
    green: 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800 text-green-700 dark:text-green-400',
    blue: 'bg-blue-50 border-blue-200 dark:bg-blue-900/20 dark:border-blue-800 text-blue-700 dark:text-blue-400',
    orange: 'bg-orange-50 border-orange-200 dark:bg-orange-900/20 dark:border-orange-800 text-orange-700 dark:text-orange-400',
  }

  return (
    <div className={cn('p-4 rounded-lg border text-center', colors[color])}>
      <Icon className="h-5 w-5 mx-auto mb-2" />
      <p className="text-sm font-medium">{title}</p>
      <p className="text-xl font-bold">{value}</p>
    </div>
  )
}