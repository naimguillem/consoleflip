import { BaseConnector } from './base'
import type { ConnectorQuery, ConnectorResult, ConnectorConfig, PriceEntryInput } from './types'
import { PriceType, RetroCondition, Region, SourceType } from '@prisma/client'

interface PriceChartingConfig {
  apiKey: string
  username?: string
  password?: string
}

interface PriceChartingProduct {
  id: string
  title: string
  console: string
  genre: string
  releaseDate: string
  publisher: string
  developer: string
  upc: string
  priceChartingId: number
  prices: {
    loose: number | null
    complete: number | null
    new: number | null
    graded: number | null
    boxOnly: number | null
    manualOnly: number | null
  }
  images: {
    box: string
    cart: string
    screenshot: string
  }
  variants: Array<{
    id: number
    name: string
    condition: string
    price: number | null
  }>
}

interface PriceChartingSearchResponse {
  products: PriceChartingProduct[]
  total: number
  page: number
  perPage: number
}

interface PriceChartingProductDetail extends PriceChartingProduct {
  variants: Array<{
    id: number
    name: string
    condition: string
    price: number | null
    loosePrice: number | null
    completePrice: number | null
    newPrice: number | null
    gradedPrice: number | null
    boxOnlyPrice: number | null
    manualOnlyPrice: number | null
  }>
}

interface PriceChartingSearchResponse {
  products: PriceChartingProduct[]
  total: number
  page: number
  perPage: number
  totalPages: number
}

export class PriceChartingConnector extends BaseConnector {
  readonly slug = 'pricecharting'
  readonly name = 'PriceCharting'
  readonly type = SourceType.PRICE_GUIDE
  readonly rateLimit = { requests: 1000, windowMs: 60 * 60 * 1000 } // 1000 req/hour

  private apiKey: string
  private username?: string
  private password?: string
  private baseUrl = 'https://www.pricecharting.com/api'

  constructor(config: ConnectorConfig) {
    super(config)
    const pcConfig = config.config as { apiKey: string; username?: string; password?: string }
    this.apiKey = pcConfig.apiKey
    this.username = pcConfig.username
    this.password = pcConfig.password
  }

  getConfig(): ConnectorConfig {
    return {
      slug: this.slug,
      name: this.name,
      type: this.type,
      baseUrl: this.baseUrl,
      apiKey: this.apiKey,
      rateLimit: this.rateLimit,
      enabled: true,
      requiresAuth: true,
      license: 'pricecharting-commercial',
      isActive: true,
      config: {
        apiKey: this.apiKey,
      },
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      const response = await this.makeRequest<PriceChartingSearchResponse>('/products', { 
        q: 'test', 
        limit: 1 
      })
      return response.products.length >= 0
    } catch {
      return false
    }
  }

  private async makeRequest<T>(endpoint: string, params: Record<string, any>): Promise<T> {
    const url = new URL(`${this.baseUrl}${endpoint}`)
    
    // Add authentication
    url.searchParams.set('t', this.apiKey)
    
    // Add query parameters
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value))
      }
    })

    const response = await fetch(url.toString(), {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'ConsoleFlip/1.0',
      },
      signal: AbortSignal.timeout(30000),
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`PriceCharting API error: ${response.status} ${response.statusText} - ${errorText}`)
    }

    return response.json()
  }

  async search(query: ConnectorQuery): Promise<ConnectorResult> {
    await this.checkRateLimit()

    const keywords = [
      query.title,
      query.modelCode,
      query.productCode,
      query.barcode,
    ].filter(Boolean).join(' ')

    const params: Record<string, any> = {
      q: keywords,
      limit: query.limit ?? 20,
    }

    if (query.platformFamily) {
      params.console = query.platformFamily
    }
    if (query.region) {
      params.region = query.region
    }

    const response = await this.makeRequest<PriceChartingSearchResponse>('/products', params)

    const entries = (response.products || []).map(product => this.mapProduct(product, query))
    
    return {
      entries,
      totalCount: response.total ?? entries.length,
      hasMore: response.totalPages > (response.page ?? 1),
    }
  }

  async getById(sourceReference: string): Promise<PriceEntryInput | null> {
    try {
      const product = await this.makeRequest<PriceChartingProductDetail>(`/products/${sourceReference}`, {})
      return this.mapProductDetail(sourceReference, {} as ConnectorQuery)
    } catch {
      return null
    }
  }

  private mapProduct(product: PriceChartingProduct, query: ConnectorQuery): PriceEntryInput {
    const prices = product.prices || {}
    const conditions = [
      { condition: 'MINT' as const, price: prices.new, type: PriceType.SOLD_PRICE },
      { condition: 'EXCELLENT' as const, price: prices.complete, type: PriceType.SOLD_PRICE },
      { condition: 'GOOD' as const, price: prices.loose, type: PriceType.SOLD_PRICE },
      { condition: 'FAIR' as const, price: prices.loose, type: PriceType.SOLD_PRICE },
      { condition: 'POOR' as const, price: prices.loose, type: PriceType.SOLD_PRICE },
      { condition: 'SEALED' as const, price: prices.new, type: PriceType.SOLD_PRICE },
      { condition: 'CIB' as const, price: prices.complete, type: PriceType.SOLD_PRICE },
      { condition: 'COMPLETE_NO_BOX' as const, price: prices.complete, type: PriceType.SOLD_PRICE },
      { condition: 'CARTRIDGE_ONLY' as const, price: prices.loose, type: PriceType.SOLD_PRICE },
      { condition: 'BOX_ONLY' as const, price: prices.boxOnly, type: PriceType.SOLD_PRICE },
      { condition: 'MANUAL_ONLY' as const, price: prices.manualOnly, type: PriceType.SOLD_PRICE },
      { condition: 'CASE_ONLY' as const, price: prices.loose, type: PriceType.SOLD_PRICE },
    ].filter(p => p.price !== null && p.price !== undefined)

    // Return the best match based on condition or return the first available
    const bestMatch = conditions[0] // Default to first available (MINT)
    
    return {
      consoleVariantId: undefined,
      gameVariantId: undefined,
      accessoryKey: undefined,
      price: bestMatch.price!,
      currency: 'USD',
      priceType: bestMatch.type,
      condition: bestMatch.condition,
      region: 'NTSC_U', // Default, will be refined
      subRegion: undefined,
      sourceSlug: this.slug,
      sourceUrl: `https://www.pricecharting.com/game/${product.console}/${product.id}`,
      sourceReference: String(product.priceChartingId),
      saleDate: new Date(),
      isSold: true,
      saleFormat: 'BUY_IT_NOW',
      shippingCost: 0,
      fees: 0,
      lotSize: 1,
      lotDescription: product.title,
      confidence: 'HIGH',
      verified: true,
      notes: `PriceCharting: ${product.title} (${product.console})`,
      importBatchId: `pricecharting-${Date.now()}`,
    }
  }

  private mapProductDetail(sourceReference: string, query: ConnectorQuery): PriceEntryInput | null {
    // For detailed product lookup, we'd need to fetch the specific product
    // This is a simplified version - in practice you'd fetch the detailed product
    return null
  }
}

export function createPriceChartingConnector(config: ConnectorConfig): PriceChartingConnector {
  return new PriceChartingConnector(config)
}