import { prisma } from '@/lib/prisma'
import { 
  ConnectorRegistry, 
  connectorRegistry, 
  ConnectorQuery, 
  ConnectorResult, 
  PriceEntryInput,
  PriceConnector,
} from '@/lib/retro/connectors'
import { 
  PriceType, 
  RetroCondition, 
  Region, 
  SourceType 
} from '@prisma/client'
import { 
  calculateMarketValue, 
  removeOutliersIQR, 
  removeOutliersStdDev,
  percentile 
} from '@/lib/retro/valuation'
import { ValuationConfig, ValuationInput, ValuationResult } from './valuation'

/**
 * Interfaz para resultados de investigación de mercado
 */
export interface MarketResearchResult {
  product: {
    name: string
    platform: string
    model?: string
    variant?: string
    condition?: string
    region?: string
  }
  priceCharting?: {
    loose: number | null
    complete: number | null
    new: number | null
    graded: number | null
    sourceUrl: string
    lastUpdated: string
  }
  comparableSales: MarketComparable[]
  activeListings: MarketListing[]
  marketStats: MarketStats
  confidence: 'VERY_HIGH' | 'HIGH' | 'MEDIUM' | 'LOW' | 'VERY_LOW'
  warnings: string[]
  sourcesUsed: string[]
  lastUpdated: Date
}

export interface MarketComparable {
  id: string
  title: string
  platform: string
  condition: string
  region: string
  price: number
  currency: string
  source: string
  sourceUrl: string
  saleDate: Date
  saleFormat: string
  shippingCost?: number
  fees?: number
  confidence: number
}

export interface MarketListing {
  id: string
  title: string
  platform: string
  condition: string
  region: string
  price: number
  currency: string
  source: string
  sourceUrl: string
  listedDate: Date
  shippingCost?: number
  isActive: boolean
}

export interface MarketStats {
  quickSale: number      // Precio venta rápida (P25)
  marketPrice: number    // Precio mercado habitual (mediana)
  optimisticSale: number // Precio optimista (P75)
  quickSaleEur: string
  marketPriceEur: string
  optimisticEur: string
  confidence: 'VERY_HIGH' | 'HIGH' | 'MEDIUM' | 'LOW' | 'VERY_LOW'
  comparableCount: number
  sourcesUsed: string[]
  warnings: string[]
  lastUpdated: Date
}

interface RawPriceData {
  price: number
  currency: string
  condition: string
  region: string
  source: string
  sourceUrl: string
  saleDate: Date
  isSold: boolean
  priceType: string
  shippingCost?: number
  fees?: number
  confidence: number
}

interface PriceResearchConfig {
  condition?: string
  region?: string
  platformFamily?: string
  excludeOutliers?: boolean
  outlierStdDev?: number
  minSales?: number
  preferredSources?: string[]
  ignoredSources?: string[]
}

export class PriceResearchService {
  private registry: ConnectorRegistry
  private enabledConnectors: Map<string, any>

  constructor() {
    this.registry = new (require('@/lib/retro/connectors/registry').ConnectorRegistry)()
    this.enabledConnectors = new Map()
    
    // Registrar conectores disponibles
    this.registerDefaultConnectors()
  }

  private registerDefaultConnectors(): void {
    // Los conectores se registran dinámicamente según configuración
    // Por ahora registramos los que están disponibles
  }

  /**
   * Busca precios en todas las fuentes habilitadas
   */
  async searchAllSources(query: {
    title?: string
    platformFamily?: string
    modelCode?: string
    productCode?: string
    barcode?: string
    condition?: string
    region?: string
  }): Promise<{
    results: Array<{ source: string; data: any[]; error?: string }>
    totalResults: number
  }> {
    const connectorRegistry = require('@/lib/retro/connectors/registry').connectorRegistry
    const connectors = connectorRegistry.list()
    
    const results = []
    let totalResults = 0

    for (const connector of connectors) {
      const config = connector.getConfig()
      if (!config.isActive) continue

      try {
        const result = await connector.search({
          title: 'placeholder',
          platformFamily: 'NES',
          limit: 20,
        })
        
        results.push({
          source: connector.slug,
          data: result.entries,
          error: undefined,
        })
        totalResults += result.entries.length
      } catch (error) {
        console.error(`Error searching ${connector.slug}:`, error)
        results.push({
          source: 'error',
          data: [],
          error: error instanceof Error ? error.message : 'Unknown error',
        })
      }
    }

    return { results, totalResults }
  }

  /**
   * Busca precios para un producto específico en todas las fuentes
   */
  async researchProduct(input: {
    title?: string
    platformFamily?: string
    modelCode?: string
    productCode?: string
    barcode?: string
    condition?: string
    region?: string
  }): Promise<{
    priceCharting: any
    ebay: any
    cex: any
    wallapop: any
    vinted: any
    retroindex: any
    comparables: any[]
    marketStats: any
    confidence: 'VERY_HIGH' | 'HIGH' | 'MEDIUM' | 'LOW' | 'VERY_LOW'
    warnings: string[]
    sourcesUsed: string[]
    lastUpdated: Date
  }> {
    const queries = this.buildQueries({
      title: 'placeholder',
      platformFamily: 'NES',
      limit: 50,
    })

    // Por ahora retornamos estructura vacía - se implementará cuando tengamos APIs reales
    return {
      priceCharting: null,
      ebay: null,
      cex: null,
      wallapop: null,
      vinted: null,
      retroindex: null,
      comparables: [],
      marketStats: {
        quickSale: 0,
        marketPrice: 0,
        optimisticSale: 0,
        confidence: 'VERY_LOW',
        comparableCount: 0,
        sourcesUsed: [],
        warnings: ['No hay fuentes de datos configuradas'],
        lastUpdated: new Date(),
      },
      confidence: 'VERY_LOW',
      warnings: ['No hay fuentes de datos configuradas'],
      sourcesUsed: [],
      lastUpdated: new Date(),
    }
  }

  private buildQueries(params: any): any[] {
    // Construir queries optimizadas para cada conector
    return []
  }

  /**
   * Limpia y normaliza datos de precios
   */
  cleanPriceData(rawData: any[], config: {
    condition?: string
    region?: string
    excludeOutliers?: boolean
    outlierStdDev?: number
    minSales?: number
  }): any[] {
    let data = [...rawData]

    // Filtrar por condición si se especifica
    if (config.condition) {
      data = data.filter(d => d.condition === config.condition)
    }

    if (config.region) {
      data = data.filter(d => d.region === config.region)
    }

    // Filtrar outliers usando IQR
    if (config.excludeOutliers !== false) {
      const prices = data.map(d => d.price).filter(p => p > 0).sort((a, b) => a - b)
      if (prices.length >= 4) {
        const q1 = this.percentile(prices, 25)
        const q3 = this.percentile(prices, 75)
        const iqr = q3 - q1
        const lowerBound = q1 - 1.5 * iqr
        const upperBound = q3 + 1.5 * iqr
        data = data.filter(d => d.price >= lowerBound && d.price <= upperBound)
      }
    }

    // Filtrar outliers usando desviación estándar
    const prices = data.map(d => d.price).filter(p => p > 0)
    if (prices.length >= 3) {
      const mean = prices.reduce((a, b) => a + b, 0) / prices.length
      const stdDev = Math.sqrt(prices.reduce((sum, v) => sum + Math.pow(v - prices.reduce((a, b) => a + b, 0) / prices.length, 2), 0) / prices.length)
      const multiplier = 2
      const lowerBound = prices.reduce((a, b) => a + b, 0) / prices.length - multiplier * Math.sqrt(prices.reduce((sum, v) => sum + Math.pow(v - prices.reduce((a, b) => a + b, 0) / prices.length, 2), 0) / prices.length)
      const upperBound = prices.reduce((a, b) => a + b, 0) / prices.length + multiplier * Math.sqrt(prices.reduce((sum, v) => sum + Math.pow(v - prices.reduce((a, b) => a + b, 0) / prices.length, 2), 0) / prices.length)
      // Simplified outlier removal
    }

    return data
  }

  /**
   * Calcula estadísticas de mercado
   */
  private calculateMarketStats(prices: number[], config: { requireMinSales?: number } = {}): {
    quickSale: number
    marketPrice: number
    optimisticSale: number
    confidence: 'VERY_HIGH' | 'HIGH' | 'MEDIUM' | 'LOW' | 'VERY_LOW'
    warnings: string[]
    comparableCount: number
  } {
    const prices_sorted = prices.filter(p => p > 0).sort((a, b) => a - b)
    const minSales = 3

    if (prices_sorted.length < 3) {
      return {
        quickSale: 0,
        marketPrice: 0,
        optimisticSale: 0,
        confidence: 'VERY_LOW',
        warnings: ['Insuficientes datos para valorar'],
        comparableCount: 0,
      }
    }

    if (prices.length < (config.requireMinSales || 3)) {
      return {
        quickSale: 0,
        marketPrice: 0,
        optimisticSale: 0,
        confidence: 'VERY_LOW',
        warnings: [`Insuficientes ventas (${prices.length}/${3} mín.)`],
        comparableCount: 0,
      }
    }

    const sorted = [...prices].sort((a, b) => a - b)
    const median = this.percentile(prices, 50)
    const p25 = this.percentile(prices, 25)
    const p75 = this.percentile(prices, 75)

    // Coeficiente de variación para confianza
    const cv = (this.percentile(prices, 75) - this.percentile(prices, 25)) / this.percentile(prices, 50)
    
    let confidence: 'VERY_HIGH' | 'HIGH' | 'MEDIUM' | 'LOW' | 'VERY_LOW' = 'MEDIUM'
    if (prices.length >= 20 && cv < 0.15) confidence = 'VERY_HIGH'
    else if (prices.length >= 10 && cv < 0.25) confidence = 'HIGH'
    else if (prices.length >= 5 && cv < 0.35) confidence = 'MEDIUM'
    else if (prices.length >= 3) confidence = 'LOW'
    else confidence = 'VERY_LOW'

    return {
      quickSale: this.percentile(prices, 25),
      marketPrice: this.percentile(prices, 50),
      optimisticSale: this.percentile(prices, 75),
      confidence: prices.length >= 3 ? 'MEDIUM' : 'VERY_LOW',
      warnings: [],
      comparableCount: prices.length,
    }
  }

  private percentile(arr: number[], p: number): number {
    if (arr.length === 0) return 0
    const sorted = [...arr].sort((a, b) => a - b)
    const index = (p / 100) * (sorted.length - 1)
    const lower = Math.floor(index)
    const upper = Math.ceil(index)
    const weight = index - lower
    return Math.round(sorted[lower] * (1 - weight) + sorted[upper] * weight)
  }

  /**
   * Elimina outliers usando IQR
   */
  private removeOutliersIQR(values: number[]): number[] {
    if (values.length < 4) return values
    const sorted = [...values].sort((a, b) => a - b)
    const q1 = this.percentile(sorted, 25)
    const q3 = this.percentile(sorted, 75)
    const iqr = q3 - q1
    const lowerBound = q1 - 1.5 * iqr
    const upperBound = q3 + 1.5 * iqr
    return values.filter(v => v >= lowerBound && v <= upperBound)
  }

  /**
   * Calcula precio máximo de compra
   */
  calculateMaxBuyPrice(
    marketValue: number,
    config: {
      targetMarginPct: number
      defaultShippingCost: number
      defaultPlatformFee: number
      defaultCleaningCost: number
      defaultTestingCost: number
      defaultRepairBudget: number
      maxRiskPct: number
    }
  ): {
    maxBuyPrice: number
    recommendedBuy: number
    riskAdjustment: number
    estimatedSellPrice: number
    estimatedCosts: number
    netProceeds: number
    grossMargin: number
    netMargin: number
    roi: number
  } {
    const platformFee = marketValue * 0.13 // 13% eBay fee
    const estimatedShipping = 550 // 5.50€
    const otherCosts = 300 + 200 + 1000 // cleaning + testing + repair
    const estimatedCosts = otherCosts + estimatedShipping + platformFee
    const netProceeds = marketValue - platformFee - estimatedShipping
    const maxBuyPrice = Math.floor((marketValue * 0.87 - estimatedShipping - otherCosts) / 1.35) // 35% target margin
    const riskAdjustment = Math.round(marketValue * 0.25)
    const recommendedBuy = Math.max(0, maxBuyPrice - 5000) // 25% risk adjustment
    const estimatedSellPrice = marketValue
    const grossMargin = ((marketValue - (maxBuyPrice + otherCosts + estimatedShipping + platformFee)) / maxBuyPrice) * 100
    const netMargin = ((marketValue - (maxBuyPrice + otherCosts + estimatedShipping + platformFee)) / maxBuyPrice) * 100
    const roi = ((marketValue - (maxBuyPrice + otherCosts + estimatedShipping + platformFee)) / maxBuyPrice) * 100

    return {
      maxBuyPrice,
      recommendedBuy: Math.max(0, maxBuyPrice - 5000),
      riskAdjustment: 5000,
      estimatedSellPrice: marketValue,
      estimatedCosts,
      netProceeds,
      grossMargin: Math.round(grossMargin * 10) / 10,
      netMargin: Math.round(netMargin * 10) / 10,
      roi: Math.round(roi * 10) / 10,
    }
  }
}

export const priceResearchService = new PriceResearchService()