/**
 * Utilidades de cálculo para ConsoleFlip
 * Todas las funciones son puras y determinísticas para facilitar testing
 */

export interface PurchaseCosts {
  purchasePrice: number
  shippingCost: number
  repairCost: number
  accessoriesCost: number
  otherCosts: number
}

export interface SaleCosts {
  salePrice: number
  saleFees: number
}

export interface CalculatedMetrics {
  totalCost: number
  netProfit: number
  margin: number
  roi: number
  breakEvenPrice: number
  maxPurchasePriceForTargetProfit: (targetProfit: number) => number
  minSalePriceForNoLoss: number
  scenarios: {
    optimistic: number
    realistic: number
    conservative: number
  }
}

/**
 * Calcula el coste total de compra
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
 * Calcula el beneficio neto
 */
export function calculateNetProfit(totalCost: number, sale: SaleCosts): number {
  return sale.salePrice - totalCost - sale.saleFees
}

/**
 * Calcula el margen de beneficio (%)
 */
export function calculateMargin(netProfit: number, totalCost: number): number {
  if (totalCost <= 0) return 0
  return (netProfit / totalCost) * 100
}

/**
 * Calcula el ROI (Return on Investment) (%)
 */
export function calculateROI(netProfit: number, totalCost: number): number {
  if (totalCost <= 0) return 0
  return (netProfit / totalCost) * 100
}

/**
 * Calcula el precio de equilibrio (mínimo para no perder dinero)
 */
export function calculateBreakEvenPrice(totalCost: number, saleFees: number): number {
  return totalCost + saleFees
}

/**
 * Calcula el precio máximo de compra para alcanzar un beneficio objetivo
 */
export function calculateMaxPurchasePriceForTargetProfit(
  targetProfit: number,
  otherCosts: Omit<PurchaseCosts, 'purchasePrice'>,
  estimatedSalePrice: number,
  saleFees: number
): number {
  const fixedCosts =
    otherCosts.shippingCost +
    otherCosts.repairCost +
    otherCosts.accessoriesCost +
    otherCosts.otherCosts

  return estimatedSalePrice - saleFees - fixedCosts - targetProfit
}

/**
 * Calcula el precio mínimo de venta para no perder dinero
 */
export function calculateMinSalePriceForNoLoss(
  totalCost: number,
  saleFees: number
): number {
  return totalCost + saleFees
}

/**
 * Calcula escenarios de beneficio (optimista, realista, conservador)
 * Asume variaciones en el precio de venta final
 */
export function calculateScenarios(
  totalCost: number,
  estimatedSalePrice: number,
  saleFees: number
): { optimistic: number; realistic: number; conservative: number } {
  const baseProfit = estimatedSalePrice - totalCost - saleFees

  return {
    optimistic: baseProfit * 1.15, // 15% mejor que lo estimado
    realistic: baseProfit,         // Precio estimado exacto
    conservative: baseProfit * 0.8, // 20% peor que lo estimado
  }
}

/**
 * Calcula todas las métricas de una operación
 */
export function calculateAllMetrics(
  purchaseCosts: PurchaseCosts,
  estimatedSalePrice: number,
  saleFees: number,
  _targetProfit: number = 30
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
 * Calcula la comisión de venta según plataforma
 */
export function calculatePlatformFee(
  platform: string,
  salePrice: number,
  customFeePercent?: number
): number {
  const feePercent = customFeePercent ?? getDefaultPlatformFee(platform)
  return (salePrice * feePercent) / 100
}

/**
 * Comisiones por defecto por plataforma (en porcentaje)
 */
export function getDefaultPlatformFee(platform: string): number {
  const fees: Record<string, number> = {
    VINTED: 5, // Vinted cobra al comprador, pero hay fee de "protección al comprador"
    WALLAPOP: 0, // Wallapop no cobra comisión en ventas entre particulares (envío aparte)
    EBAY: 13, // eBay ~12.8% + fee fijo
    FACEBOOK_MARKETPLACE: 5, // Meta cobra 5% en envíos
    CASH_CONVERTERS: 0, // Tienda física, precio acordado
    GAME: 0, // Tienda física
    CEC: 0, // Tienda física
    OTHER: 10,
  }
  return fees[platform.toUpperCase()] ?? 10
}

/**
 * Evalúa una oportunidad y devuelve su rating
 */
export interface OpportunityEvaluation {
  rating: 'GOOD' | 'QUESTIONABLE' | 'NOT_PROFITABLE' | 'UNKNOWN'
  potentialProfit: number | null
  potentialMargin: number | null
  reasons: string[]
}

export function evaluateOpportunity(
  listedPrice: number,
  estimatedMarketPrice: number | null,
  condition: string,
  platform: string,
  estimatedFees: number = 0,
  estimatedRepairCost: number = 0,
  targetMinProfit: number = 30
): OpportunityEvaluation {
  const reasons: string[] = []

  // Si no hay precio de mercado estimado, no podemos evaluar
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
  const potentialMargin = totalCost > 0 ? (potentialProfit / totalCost) * 100 : 0

  // Evaluar
  if (potentialProfit < 0) {
    reasons.push(`Pérdida estimada de ${Math.abs(potentialProfit).toFixed(2)}€`)
    return { rating: 'NOT_PROFITABLE', potentialProfit, potentialMargin, reasons }
  }

  if (potentialProfit < targetMinProfit) {
    reasons.push(`Beneficio (${potentialProfit.toFixed(2)}€) por debajo del mínimo (${targetMinProfit}€)`)
    return { rating: 'QUESTIONABLE', potentialProfit, potentialMargin, reasons }
  }

  if (potentialMargin < 20) {
    reasons.push(`Margen (${potentialMargin.toFixed(1)}%) por debajo del 20%`)
    return { rating: 'QUESTIONABLE', potentialProfit, potentialMargin, reasons }
  }

  reasons.push(`Buen beneficio potencial: ${potentialProfit.toFixed(2)}€ (${potentialMargin.toFixed(1)}% margen)`)
  return { rating: 'GOOD', potentialProfit, potentialMargin, reasons }
}

/**
 * Calcula estadísticas de precios de mercado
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
  const mean = sum / allPrices.length
  
  const mid = Math.floor(allPrices.length / 2)
  const median = allPrices.length % 2 === 0
    ? (allPrices[mid - 1] + allPrices[mid]) / 2
    : allPrices[mid]

  const range = max - min

  // Precio recomendado: mediana de precios vendidos si hay, si no media de anunciados * 0.95
  let recommendedSalePrice = median
  if (soldPrices.length === 0) {
    recommendedSalePrice = mean * 0.95 // Los precios anunciados suelen ser más altos que los reales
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
 * Formatea número como moneda EUR
 */
export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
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
 * Formatea número con separadores de miles
 */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat('es-ES').format(value)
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
  
  // Inicializar últimos N meses
  for (let i = monthsBack - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    result[key] = 0
  }

  // Agregar datos
  for (const item of data) {
    const key = `${item.date.getFullYear()}-${String(item.date.getMonth() + 1).padStart(2, '0')}`
    if (result[key] !== undefined) {
      result[key] += item.value
    }
  }

  return Object.entries(result).map(([month, value]) => ({ month, value }))
}