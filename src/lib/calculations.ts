/**
 * Utilidades de cálculo para ConsoleFlip
 * Todas las funciones trabajan en CÉNTIMOS (enteros) para evitar errores de redondeo
 * 1€ = 100 céntimos
 */

export interface PurchaseCosts {
  purchasePrice: number    // céntimos
  shippingCost: number     // céntimos
  repairCost: number       // céntimos
  accessoriesCost: number  // céntimos
  otherCosts: number       // céntimos
}

export interface SaleCosts {
  salePrice: number        // céntimos
  saleFees: number         // céntimos
}

export interface CalculatedMetrics {
  totalCost: number              // céntimos
  netProfit: number              // céntimos
  margin: number                 // porcentaje (ej: 35.5 = 35.5%)
  roi: number                    // porcentaje
  breakEvenPrice: number         // céntimos
  maxPurchasePriceForTargetProfit: (targetProfit: number) => number  // céntimos
  minSalePriceForNoLoss: number  // céntimos
  scenarios: {
    optimistic: number           // céntimos
    realistic: number            // céntimos
    conservative: number         // céntimos
  }
}

/**
 * Convierte euros a céntimos
 */
export function eurosToCents(euros: number): number {
  return Math.round(euros * 100)
}

/**
 * Convierte céntimos a euros
 */
export function centsToEuros(cents: number): number {
  return cents / 100
}

/**
 * Formatea céntimos como moneda EUR
 */
export function formatCurrency(cents: number): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)
}

/**
 * Formatea porcentaje
 */
export function formatPercent(value: number): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value / 100)
}

/**
 * Calcula el coste total de compra (en céntimos)
 */
export function calculateTotalCost(costs: PurchaseCosts): number {
  return (
    costs.purchasePrice +
    costs.shippingCost +
    costs.repairCost +
    costs.accessoriesCost +
    costs.otherCosts
  )
}

/**
 * Calcula el beneficio neto (en céntimos)
 */
export function calculateNetProfit(totalCost: number, sale: SaleCosts): number {
  return sale.salePrice - totalCost - sale.saleFees
}

/**
 * Calcula el margen de beneficio (%)
 */
export function calculateMargin(netProfit: number, totalCost: number): number {
  if (totalCost <= 0) return 0
  return Math.round((netProfit / totalCost) * 100 * 10) / 10  // 1 decimal
}

/**
 * Calcula el ROI (Return on Investment) (%)
 */
export function calculateROI(netProfit: number, totalCost: number): number {
  if (totalCost <= 0) return 0
  return Math.round((netProfit / totalCost) * 100 * 10) / 10  // 1 decimal
}

/**
 * Calcula el precio de equilibrio (mínimo para no perder dinero) en céntimos
 */
export function calculateBreakEvenPrice(totalCost: number, saleFees: number): number {
  return totalCost + saleFees
}

/**
 * Calcula el precio máximo de compra para alcanzar un beneficio objetivo (en céntimos)
 */
export function calculateMaxPurchasePriceForTargetProfit(
  targetProfit: number,           // céntimos
  otherCosts: Omit<PurchaseCosts, 'purchasePrice'>,  // céntimos
  estimatedSalePrice: number,     // céntimos
  saleFees: number                // céntimos
): number {
  const fixedCosts =
    otherCosts.shippingCost +
    otherCosts.repairCost +
    otherCosts.accessoriesCost +
    otherCosts.otherCosts

  return estimatedSalePrice - saleFees - fixedCosts - targetProfit
}

/**
 * Calcula el precio mínimo de venta para no perder dinero (en céntimos)
 */
export function calculateMinSalePriceForNoLoss(
  totalCost: number,
  saleFees: number
): number {
  return totalCost + saleFees
}

/**
 * Calcula escenarios de beneficio (optimista, realista, conservador) en céntimos
 */
export function calculateScenarios(
  totalCost: number,
  estimatedSalePrice: number,
  saleFees: number
): { optimistic: number; realistic: number; conservative: number } {
  const baseProfit = estimatedSalePrice - totalCost - saleFees

  return {
    optimistic: Math.round(baseProfit * 1.15),
    realistic: baseProfit,
    conservative: Math.round(baseProfit * 0.8),
  }
}

/**
 * Calcula todas las métricas de una operación
 */
export function calculateAllMetrics(
  purchaseCosts: PurchaseCosts,
  estimatedSalePrice: number,
  saleFees: number,
  targetProfit: number = 3000  // 30€ en céntimos
): CalculatedMetrics {
  const totalCost = calculateTotalCost(purchaseCosts)
  const sale: SaleCosts = { salePrice: estimatedSalePrice, saleFees }
  const netProfit = calculateNetProfit(totalCost, sale)
  const margin = calculateMargin(netProfit, totalCost)
  const roi = calculateROI(netProfit, totalCost)
  const breakEvenPrice = calculateBreakEvenPrice(totalCost, saleFees)
  const minSalePriceForNoLoss = calculateMinSalePriceForNoLoss(totalCost, saleFees)
  const scenarios = calculateScenarios(totalCost, estimatedSalePrice, saleFees)

  return {
    totalCost,
    netProfit,
    margin,
    roi,
    breakEvenPrice,
    maxPurchasePriceForTargetProfit: (target: number) =>
      calculateMaxPurchasePriceForTargetProfit(
        target,
        {
          shippingCost: purchaseCosts.shippingCost,
          repairCost: purchaseCosts.repairCost,
          accessoriesCost: purchaseCosts.accessoriesCost,
          otherCosts: purchaseCosts.otherCosts,
        },
        estimatedSalePrice,
        saleFees
      ),
    minSalePriceForNoLoss,
    scenarios,
  }
}

/**
 * Calcula la comisión de venta según plataforma (en céntimos)
 */
export function calculatePlatformFee(
  platform: string,
  salePriceCents: number,
  customFeePercent?: number
): number {
  const feePercent = customFeePercent ?? getDefaultPlatformFee(platform)
  return Math.round((salePriceCents * feePercent) / 100)
}

/**
 * Comisiones por defecto por plataforma (en porcentaje)
 */
export function getDefaultPlatformFee(platform: string): number {
  const fees: Record<string, number> = {
    VINTED: 5,
    WALLAPOP: 0,
    EBAY: 13,
    FACEBOOK_MARKETPLACE: 5,
    CASH_CONVERTERS: 0,
    GAME: 0,
    CEC: 0,
    OTHER: 10,
  }
  return fees[platform.toUpperCase()] ?? 10
}

/**
 * Evalúa una oportunidad y devuelve su rating
 */
export interface OpportunityEvaluation {
  rating: 'GOOD' | 'QUESTIONABLE' | 'NOT_PROFITABLE' | 'UNKNOWN'
  potentialProfit: number | null      // céntimos
  potentialMargin: number | null      // porcentaje * 10 (1 decimal)
  reasons: string[]
}

export function evaluateOpportunity(
  listedPrice: number,              // céntimos
  estimatedMarketPrice: number | null,  // céntimos
  condition: string,
  platform: string,
  estimatedFees: number = 0,        // céntimos
  estimatedRepairCost: number = 0,  // céntimos
  targetMinProfit: number = 3000    // céntimos (30€)
): OpportunityEvaluation {
  const reasons: string[] = []

  if (estimatedMarketPrice === null || estimatedMarketPrice === undefined) {
    return {
      rating: 'UNKNOWN',
      potentialProfit: null,
      potentialMargin: null,
      reasons: ['Falta precio de mercado estimado para evaluar'],
    }
  }

  const totalCost = listedPrice + estimatedFees + estimatedRepairCost
  const potentialProfit = estimatedMarketPrice - totalCost
  const potentialMargin = totalCost > 0 ? Math.round((potentialProfit / totalCost) * 100 * 10) / 10 : 0

  if (potentialProfit < 0) {
    reasons.push(`Pérdida estimada de ${formatCurrency(Math.abs(potentialProfit))}`)
    return { rating: 'NOT_PROFITABLE', potentialProfit, potentialMargin, reasons }
  }

  if (potentialProfit < targetMinProfit) {
    reasons.push(`Beneficio (${formatCurrency(potentialProfit)}) por debajo del mínimo (${formatCurrency(targetMinProfit)})`)
    return { rating: 'QUESTIONABLE', potentialProfit, potentialMargin, reasons }
  }

  if (potentialMargin < 20) {
    reasons.push(`Margen (${potentialMargin.toFixed(1)}%) por debajo del 20%`)
    return { rating: 'QUESTIONABLE', potentialProfit, potentialMargin, reasons }
  }

  reasons.push(`Buen beneficio potencial: ${formatCurrency(potentialProfit)} (${potentialMargin.toFixed(1)}% margen)`)
  return { rating: 'GOOD', potentialProfit, potentialMargin, reasons }
}

/**
 * Calcula estadísticas de precios de mercado (en céntimos)
 */
export interface MarketStats {
  count: number
  min: number
  max: number
  mean: number
  median: number
  range: number
  recommendedSalePrice: number
  listedPrices: number[]
  soldPrices: number[]
}

export function calculateMarketStats(prices: { listed: number; sold?: number }[]): MarketStats {
  const listedPrices = prices.map(p => p.listed).filter(p => p > 0).sort((a, b) => a - b)
  const soldPrices = prices.filter(p => p.sold !== undefined).map(p => p.sold!).sort((a, b) => a - b)

  const allPrices = [...listedPrices, ...soldPrices]
  
  if (allPrices.length === 0) {
    return {
      count: 0,
      min: 0,
      max: 0,
      mean: 0,
      median: 0,
      range: 0,
      recommendedSalePrice: 0,
      listedPrices: [],
      soldPrices: [],
    }
  }

  const min = allPrices[0]
  const max = allPrices[allPrices.length - 1]
  const sum = allPrices.reduce((a, b) => a + b, 0)
  const mean = Math.round(sum / allPrices.length)
  
  const mid = Math.floor(allPrices.length / 2)
  const median = allPrices.length % 2 === 0
    ? Math.round((allPrices[mid - 1] + allPrices[mid]) / 2)
    : allPrices[mid]

  const range = max - min

  let recommendedSalePrice = median
  if (soldPrices.length === 0) {
    recommendedSalePrice = Math.round(mean * 0.95)
  }

  return {
    count: allPrices.length,
    min,
    max,
    mean,
    median,
    range,
    recommendedSalePrice,
    listedPrices,
    soldPrices,
  }
}

/**
 * Calcula días entre dos fechas
 */
export function daysBetween(start: Date, end: Date): number {
  const diffTime = Math.abs(end.getTime() - start.getTime())
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24))
}

/**
 * Agrupa datos por mes para gráficos
 */
export interface MonthlyDataPoint {
  month: string // formato YYYY-MM
  value: number
}

export function groupByMonth(
  data: { date: Date; value: number }[],
  monthsBack: number = 12
): MonthlyDataPoint[] {
  const result: Record<string, number> = {}
  const now = new Date()
  
  for (let i = monthsBack - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    result[key] = 0
  }

  for (const item of data) {
    const key = `${item.date.getFullYear()}-${String(item.date.getMonth() + 1).padStart(2, '0')}`
    if (result[key] !== undefined) {
      result[key] += item.value
    }
  }

  return Object.entries(result).map(([month, value]) => ({ month, value }))
}

/**
 * Reparto de costes en lote
 */
export type CostAllocationMethod = 'MANUAL' | 'PROPORTIONAL' | 'EQUAL'

export interface LotItemInput {
  productId?: string
  name: string
  model?: string
  variant?: string
  condition?: string
  quantity: number
  estimatedValue?: number  // céntimos - para reparto proporcional
  manualAllocation?: number  // céntimos - para reparto manual
}

export interface LotAllocationResult {
  items: Array<LotItemInput & { allocatedCost: number }>
  totalAllocated: number
  remainingUnallocated: number
}

export function allocateLotCosts(
  totalCost: number,
  items: LotItemInput[],
  method: CostAllocationMethod = 'PROPORTIONAL'
): LotAllocationResult {
  const result = items.map(item => ({ ...item, allocatedCost: 0 }))
  let totalAllocated = 0

  if (method === 'EQUAL') {
    const perItem = Math.floor(totalCost / items.length)
    let remainder = totalCost - perItem * items.length
    for (let i = 0; i < result.length; i++) {
      result[i].allocatedCost = perItem + (remainder > 0 ? 1 : 0)
      if (remainder > 0) remainder--
      totalAllocated += result[i].allocatedCost
    }
  } else if (method === 'PROPORTIONAL') {
    const totalValue = items.reduce((sum, item) => sum + (item.estimatedValue || 0), 0)
    if (totalValue > 0) {
      let remainder = totalCost
      for (let i = 0; i < result.length; i++) {
        const item = result[i]
        const itemValue = items[i].estimatedValue || 0
        const allocated = i === result.length - 1
          ? remainder
          : Math.round((itemValue / totalValue) * totalCost)
        item.allocatedCost = allocated
        remainder -= allocated
        totalAllocated += allocated
      }
    } else {
      // Fallback a igualitario si no hay valores estimados
      return allocateLotCosts(totalCost, items, 'EQUAL')
    }
  } else if (method === 'MANUAL') {
    for (let i = 0; i < result.length; i++) {
      const allocated = items[i].manualAllocation || 0
      result[i].allocatedCost = allocated
      totalAllocated += allocated
    }
  }

  return {
    items: result,
    totalAllocated,
    remainingUnallocated: totalCost - totalAllocated,
  }
}