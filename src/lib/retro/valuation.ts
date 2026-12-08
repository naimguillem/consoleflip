import { prisma } from '@/lib/prisma'
import { PriceType, RetroCondition, Region, Confidence, SourceType } from '@prisma/client'

export interface ValuationConfig {
  targetMarginPct: number
  targetRoiPct: number
  maxRiskPct: number
  defaultShippingCost: number
  defaultPlatformFee: number
  defaultCleaningCost: number
  defaultTestingCost: number
  defaultRepairBudget: number
  useMedianOverMean: boolean
  requireMinSales: number
  confidenceThreshold: Confidence
  excludeOutliers: boolean
  outlierStdDev: number
  preferredSources: string[]
  ignoredSources: string[]
  platformOverrides: Record<string, { targetMarginPct?: number }>
}

export interface ValuationInput {
  consoleVariantId?: string
  gameVariantId?: string
  accessoryKey?: string
  condition?: string
  region?: string
}

export interface ValuationResult {
  marketValue: number
  marketValueLow: number
  marketValueHigh: number
  confidence: Confidence
  maxBuyPrice: number
  recommendedBuy: number
  estimatedCosts: number
  riskAdjustment: number
  estimatedSellPrice: number
  estimatedFees: number
  estimatedShipping: number
  netProceeds: number
  grossMargin: number
  netMargin: number
  roi: number
  daysToSellEstimate: number | null
  comparableCount: number
  sourcesUsed: string[]
  warnings: string[]
  calculatedAt: Date
}

/**
 * Calculate percentile from sorted array
 */
export function percentile(arr: number[], p: number): number {
  if (arr.length === 0) return 0
  const index = (p / 100) * (arr.length - 1)
  const lower = Math.floor(index)
  const upper = Math.ceil(index)
  const weight = index - lower
  return Math.round(arr[lower] * (1 - weight) + arr[upper] * weight)
}

/**
 * Remove outliers using IQR method
 */
export function removeOutliersIQR(values: number[]): number[] {
  if (values.length < 4) return values
  const sorted = [...values].sort((a, b) => a - b)
  const q1 = percentile(sorted, 25)
  const q3 = percentile(sorted, 75)
  const iqr = q3 - q1
  const lowerBound = q1 - 1.5 * iqr
  const upperBound = q3 + 1.5 * iqr
  return values.filter(v => v >= lowerBound && v <= upperBound)
}

/**
 * Remove outliers using standard deviation
 */
export function removeOutliersStdDev(values: number[], stdDevMultiplier: number = 2): number[] {
  if (values.length < 3) return values
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  const stdDev = Math.sqrt(values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length)
  const lowerBound = mean - stdDevMultiplier * stdDev
  const upperBound = mean + stdDevMultiplier * stdDev
  return values.filter(v => v >= lowerBound && v <= upperBound)
}

/**
 * Get market statistics from PriceAggregate
 */
async function getMarketStats(input: any, config: ValuationConfig): Promise<{
  soldPrices: number[]
  listedPrices: number[]
  buybackPrices: number[]
  aggregate: any | null
  sourcesUsed: string[]
}> {
  const where: any = {}
  if (input.consoleVariantId) where.consoleVariantId = input.consoleVariantId
  if (input.gameVariantId) where.gameVariantId = input.gameVariantId
  if (input.accessoryKey) where.accessoryKey = input.accessoryKey
  if (input.condition) where.condition = input.condition
  if (input.region) where.region = input.region

  const aggregate = await prisma.priceAggregate.findFirst({
    where,
    orderBy: { lastUpdated: 'desc' },
  })

  // Also get raw entries for detailed analysis
  const entryWhere: any = { ...where, isSold: true }
  if (config.ignoredSources.length > 0) {
    entryWhere.source = { slug: { notIn: config.ignoredSources } }
  }
  if (config.preferredSources.length > 0) {
    entryWhere.source = { ...entryWhere.source, slug: { in: config.preferredSources } }
  }

  const soldEntries = await prisma.priceEntry.findMany({
    where: entryWhere,
    select: { price: true, source: { select: { slug: true } } },
  })

  const listedWhere: any = { ...where, isSold: false }
  if (config.ignoredSources.length > 0) {
    listedWhere.source = { slug: { notIn: config.ignoredSources } }
  }
  const listedEntries = await prisma.priceEntry.findMany({
    where: listedWhere,
    select: { price: true, source: { select: { slug: true } } },
  })

  const buybackWhere: any = { ...where, priceType: 'BUYBACK_PRICE' }
  const buybackEntries = await prisma.priceEntry.findMany({
    where: buybackWhere,
    select: { price: true, source: { select: { slug: true } } },
  })

  const soldPrices = soldEntries.map(e => e.price)
  const listedPrices = listedEntries.map(e => e.price)
  const buybackPrices = buybackEntries.map(e => e.price)
  const sourcesUsed: string[] = Array.from(new Set(soldEntries.map(e => e.source.slug)))

  return { soldPrices, listedPrices, buybackPrices, aggregate, sourcesUsed }
}

/**
 * Calculate market value from prices
 */
export function calculateMarketValue(
  soldPrices: number[],
  listedPrices: number[],
  config: ValuationConfig
): { value: number; low: number; high: number; confidence: Confidence; warnings: string[] } {
  const warnings: string[] = []

  // Filter outliers
  let filteredSold = config.excludeOutliers ? removeOutliersIQR(soldPrices) : soldPrices
  filteredSold = config.excludeOutliers ? removeOutliersStdDev(filteredSold, config.outlierStdDev) : filteredSold

  if (filteredSold.length < config.requireMinSales) {
    warnings.push(`Pocas ventas cerradas (${filteredSold.length}/${config.requireMinSales} mín.)`)
    if (filteredSold.length === 0 && listedPrices.length > 0) {
      warnings.push('Solo precios anunciados disponibles - menor confianza')
      // Use listed prices with discount factor
      const listedFiltered = config.excludeOutliers ? removeOutliersIQR(listedPrices) : listedPrices
      const medianListed = percentile([...listedFiltered].sort((a, b) => a - b), 50)
      return {
        value: Math.round(medianListed * 0.9), // 10% discount for listed vs sold
        low: Math.round(percentile([...listedFiltered].sort((a, b) => a - b), 25) * 0.85),
        high: Math.round(percentile([...listedFiltered].sort((a, b) => a - b), 75) * 0.95),
        confidence: 'LOW',
        warnings,
      }
    }
    return {
      value: 0,
      low: 0,
      high: 0,
      confidence: 'VERY_LOW',
      warnings: [...warnings, 'Insuficientes datos para valorar'],
    }
  }

  const sortedSold = [...filteredSold].sort((a, b) => a - b)
  const median = percentile(sortedSold, 50)
  const p25 = percentile(sortedSold, 25)
  const p75 = percentile(sortedSold, 75)

  // Determine confidence based on sample size and spread
  const cv = (p75 - p25) / median // Coefficient of variation
  let confidence: Confidence = 'MEDIUM'
  if (filteredSold.length >= 20 && cv < 0.15) confidence = 'VERY_HIGH'
  else if (filteredSold.length >= 10 && cv < 0.25) confidence = 'HIGH'
  else if (filteredSold.length >= 5 && cv < 0.35) confidence = 'MEDIUM'
  else if (filteredSold.length >= 3) confidence = 'LOW'
  else confidence = 'VERY_LOW'

  if (cv > 0.4) warnings.push(`Alta dispersión de precios (CV: ${(cv * 100).toFixed(1)}%)`)

  return {
    value: median,
    low: p25,
    high: p75,
    confidence,
    warnings,
  }
}

/**
 * Main valuation calculation
 */
export async function calculateValuation(
  input: { consoleVariantId?: string; gameVariantId?: string; accessoryKey?: string; condition?: string; region?: string },
  config: ValuationConfig
): Promise<any> {
  const { soldPrices, listedPrices, buybackPrices, aggregate, sourcesUsed } = await getMarketStats(input, config)

  const marketStats = calculateMarketValue(soldPrices, listedPrices, config)
  const warnings = [...marketStats.warnings]

  // Apply platform-specific overrides
  let targetMargin = config.targetMarginPct
  // TODO: Apply platformOverrides based on input platformFamily

  const marketValue = marketStats.value
  const marketValueLow = marketStats.low
  const marketValueHigh = marketStats.high
  const confidence = marketStats.confidence

  if (marketValue === 0) {
    return {
      marketValue: 0,
      marketValueLow: 0,
      marketValueHigh: 0,
      confidence: 'VERY_LOW',
      maxBuyPrice: 0,
      recommendedBuy: 0,
      estimatedCosts: 0,
      riskAdjustment: 0,
      estimatedSellPrice: 0,
      estimatedFees: 0,
      estimatedShipping: config.defaultShippingCost,
      netProceeds: 0,
      grossMargin: 0,
      netMargin: 0,
      roi: 0,
      daysToSellEstimate: null,
      comparableCount: soldPrices.length,
      sourcesUsed,
      warnings: [...warnings, 'Sin datos de mercado suficientes'],
      calculatedAt: new Date(),
    }
  }

  // Calculate costs
  const platformFee = Math.round(marketValue * config.defaultPlatformFee / 100)
  const estimatedShipping = config.defaultShippingCost
  const estimatedCosts = config.defaultCleaningCost + config.defaultTestingCost + config.defaultRepairBudget + estimatedShipping + platformFee

  // Net proceeds after all costs
  const netProceeds = marketValue - platformFee - estimatedShipping

  // Max buy price for target margin
  // maxBuy * (1 + targetMargin/100) = netProceeds - otherCosts
  const otherCosts = config.defaultCleaningCost + config.defaultTestingCost + config.defaultRepairBudget
  const maxBuyPrice = Math.floor((netProceeds - otherCosts) / (1 + targetMargin / 100))

  // Risk adjustment
  const riskAdjustment = Math.round(marketValue * config.maxRiskPct / 100)
  const recommendedBuy = Math.max(0, maxBuyPrice - riskAdjustment)

  // Estimated sell price (use market value as base)
  const estimatedSellPrice = marketValue
  const estimatedFees = platformFee

  // Profitability
  const grossProfit = marketValue - (recommendedBuy + otherCosts)
  const grossMargin = recommendedBuy > 0 ? (grossProfit / recommendedBuy) * 100 : 0
  const netProfit = netProceeds - recommendedBuy - otherCosts
  const netMargin = recommendedBuy > 0 ? (netProfit / recommendedBuy) * 100 : 0
  const roi = recommendedBuy > 0 ? (netProfit / recommendedBuy) * 100 : 0

  // Days to sell estimate (based on historical data)
  let daysToSellEstimate: number | null = null
  // TODO: Calculate from historical sold entries with dates

  return {
    marketValue,
    marketValueLow: marketStats.low,
    marketValueHigh: marketStats.high,
    confidence,
    maxBuyPrice,
    recommendedBuy,
    estimatedCosts: otherCosts + estimatedShipping + platformFee,
    riskAdjustment,
    estimatedSellPrice,
    estimatedFees: platformFee,
    estimatedShipping,
    netProceeds,
    grossMargin: Math.round(grossMargin * 10) / 10,
    netMargin: Math.round(netMargin * 10) / 10,
    roi: Math.round(roi * 10) / 10,
    daysToSellEstimate,
    comparableCount: soldPrices.length,
    sourcesUsed,
    warnings,
    calculatedAt: new Date(),
  }
}

/**
 * Recalculate all PriceAggregates (run as cron job)
 */
export async function recalculateAllAggregates(): Promise<void> {
  console.log('🔄 Recalculando agregados de precios...')

  // Get all unique combinations from PriceEntry
  const combinations = await prisma.priceEntry.groupBy({
    by: ['consoleVariantId', 'gameVariantId', 'accessoryType', 'accessoryPlatform', 'condition', 'region'],
    _count: { id: true },
  })

  for (const combo of combinations) {
    if (combo._count.id < 1) continue

    const where: any = {
      consoleVariantId: combo.consoleVariantId || undefined,
      gameVariantId: combo.gameVariantId || undefined,
      accessoryType: combo.accessoryType || undefined,
      accessoryPlatform: combo.accessoryPlatform || undefined,
      condition: combo.condition,
      region: combo.region,
    }

    // Remove undefined keys
    Object.keys(where).forEach(key => where[key] === undefined && delete where[key])

    const entries = await prisma.priceEntry.findMany({ where })

    const soldEntries = entries.filter(e => e.isSold && (e.priceType === 'SOLD_PRICE' || e.priceType === 'OFFER_ACCEPTED'))
    const listedEntries = entries.filter(e => !e.isSold && e.priceType === 'LISTED_PRICE')
    const buybackEntries = entries.filter(e => e.priceType === 'BUYBACK_PRICE' || e.priceType === 'TRADE_IN_PRICE')

    const soldPrices = soldEntries.map(e => e.price).sort((a, b) => a - b)
    const listedPrices = listedEntries.map(e => e.price).sort((a, b) => a - b)
    const buybackPrices = buybackEntries.map(e => e.price).sort((a, b) => a - b)

    const calcStats = (prices: number[]) => {
      if (prices.length === 0) return { count: 0, min: null, max: null, median: null, mean: null, p25: null, p75: null, stdDev: null }
      const sorted = [...prices].sort((a, b) => a - b)
      const mean = prices.reduce((a, b) => a + b, 0) / prices.length
      const stdDev = Math.sqrt(prices.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / prices.length)
      return {
        count: prices.length,
        min: sorted[0],
        max: sorted[sorted.length - 1],
        median: percentile(sorted, 50),
        mean: Math.round(mean),
        p25: percentile(sorted, 25),
        p75: percentile(sorted, 75),
        stdDev: Math.round(stdDev * 100) / 100,
      }
    }

    const soldStats = calcStats(soldEntries.map(e => e.price))
    const listedStats = calcStats(listedPrices)
    const buybackStats = calcStats(buybackPrices)

    const lastSale = soldEntries.length > 0
      ? new Date(Math.max(...soldEntries.map(e => e.saleDate?.getTime() || 0)))
      : null
    const lastListed = listedEntries.length > 0
      ? new Date(Math.max(...listedEntries.map(e => e.importedAt.getTime())))
      : null

    // Determine confidence
    let confidence: any = 'LOW'
    if (soldStats.count >= 20) confidence = 'VERY_HIGH'
    else if (soldStats.count >= 10) confidence = 'HIGH'
    else if (soldStats.count >= 5) confidence = 'MEDIUM'
    else if (soldStats.count >= 3) confidence = 'LOW'
    else confidence = 'VERY_LOW'

    // Build unique where clause for PriceAggregate upsert
    let uniqueWhere: any
    if (where.consoleVariantId) {
      uniqueWhere = { consoleVariantId: where.consoleVariantId }
    } else if (where.gameVariantId) {
      uniqueWhere = { gameVariantId: where.gameVariantId }
    } else if (where.accessoryType && where.accessoryPlatform) {
      uniqueWhere = { accessoryKey: `${where.accessoryType}:${where.accessoryPlatform}:${where.condition}:${where.region}` }
    } else {
      continue // Can't determine unique key
    }

    await prisma.priceAggregate.upsert({
      where: uniqueWhere,
      create: {
        consoleVariantId: where.consoleVariantId,
        gameVariantId: where.gameVariantId,
        accessoryKey: where.accessoryType && where.accessoryPlatform ? `${where.accessoryType}:${where.accessoryPlatform}:${where.condition}:${where.region}` : undefined,
        condition: where.condition,
        region: where.region,
        subRegion: undefined,
        soldCount: soldStats.count,
        soldMin: soldStats.min,
        soldMax: soldStats.max,
        soldMedian: soldStats.median,
        soldMean: soldStats.mean,
        soldP25: soldStats.p25,
        soldP75: soldStats.p75,
        soldStdDev: soldStats.stdDev,
        listedCount: listedStats.count,
        listedMin: listedStats.min,
        listedMax: listedStats.max,
        listedMedian: listedStats.median,
        listedMean: listedStats.mean,
        buybackCount: buybackStats.count,
        buybackMin: buybackStats.min,
        buybackMax: buybackStats.max,
        buybackMedian: buybackStats.median,
        confidence: confidence,
        lastSaleDate: lastSale,
        lastListedDate: lastListed,
        dataQualityScore: Math.min(100, soldStats.count * 5 + listedStats.count * 2),
      },
      update: {
        soldCount: soldStats.count,
        soldMin: soldStats.min,
        soldMax: soldStats.max,
        soldMedian: soldStats.median,
        soldMean: soldStats.mean,
        soldP25: soldStats.p25,
        soldP75: soldStats.p75,
        soldStdDev: soldStats.stdDev,
        listedCount: listedStats.count,
        listedMin: listedStats.min,
        listedMax: listedStats.max,
        listedMedian: listedStats.median,
        listedMean: listedStats.mean,
        buybackCount: buybackStats.count,
        buybackMin: buybackStats.min,
        buybackMax: buybackStats.max,
        buybackMedian: buybackStats.median,
        confidence: confidence,
        lastSaleDate: lastSale,
        lastListedDate: lastListed,
        dataQualityScore: Math.min(100, soldStats.count * 5 + listedStats.count * 2),
        lastUpdated: new Date(),
      },
    })
  }

  console.log('✅ Agregados recalculados')
}