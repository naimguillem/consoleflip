import { BaseConnector } from './base'
import type { ConnectorQuery, ConnectorResult, ConnectorConfig, PriceEntryInput } from './types'
import { PriceType, RetroCondition, Region, SourceType } from '@prisma/client'

interface EbayConfig {
  appId: string
  certId: string
  useSandbox: boolean
}

export class EbayConnector extends BaseConnector {
  readonly slug = 'ebay-sold'
  readonly name = 'eBay Sold Listings'
  readonly type = SourceType.MARKETPLACE_SOLD
  readonly rateLimit = { requests: 5000, windowMs: 24 * 60 * 60 * 1000 }

  private appId: string
  private certId: string
  private useSandbox: boolean
  private token: string = ''
  private tokenExpiry: number = 0

  constructor(config: ConnectorConfig) {
    super(config)
    const ebayConfig = config.config as EbayConfig
    this.appId = ebayConfig.appId
    this.certId = ebayConfig.certId
    this.useSandbox = ebayConfig.useSandbox ?? false
  }

  getConfig(): ConnectorConfig {
    return {
      slug: this.slug,
      name: this.name,
      type: this.type,
      baseUrl: this.useSandbox ? 'https://api.sandbox.ebay.com' : 'https://api.ebay.com',
      apiKey: this.appId,
      rateLimit: this.rateLimit,
      enabled: true,
      requiresAuth: true,
      license: 'ebay-api',
      isActive: true,
      config: {
        appId: this.appId,
        certId: this.certId,
        useSandbox: this.useSandbox,
      },
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.getAccessToken()
      return true
    } catch {
      return false
    }
  }

  private async getAccessToken(): Promise<string> {
    if (this.token && Date.now() < this.tokenExpiry - 60000) return this.token

    const auth = Buffer.from(`${this.appId}:${this.certId}`).toString('base64')
    const endpoint = this.useSandbox
      ? 'https://api.sandbox.ebay.com/identity/v1/oauth2/token'
      : 'https://api.ebay.com/identity/v1/oauth2/token'

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        scope: 'https://api.ebay.com/oauth/api_scope',
      }),
    })

    if (!res.ok) throw new Error('Failed to get eBay token')
    const data = await res.json()
    this.token = data.access_token ?? ''
    this.tokenExpiry = Date.now() + data.expires_in * 1000
    return this.token
  }

  async search(query: ConnectorQuery): Promise<ConnectorResult> {
    await this.checkRateLimit()
    const token = await this.getAccessToken()

    const keywords = [
      query.title,
      query.modelCode,
      query.productCode,
      query.barcode,
    ].filter(Boolean).join(' ')

    const endpoint = this.useSandbox
      ? 'https://api.sandbox.ebay.com/buy/browse/v1/item_summary/search'
      : 'https://api.ebay.com/buy/browse/v1/item_summary/search'

    const url = new URL(endpoint)
    url.searchParams.set('q', keywords)
    url.searchParams.set('filter', 'buyingOptions:{FIXED_PRICE|AUCTION},conditions:{NEW|USED_VERY_GOOD|USED_GOOD|USED_ACCEPTABLE}')
    url.searchParams.set('limit', String(query.limit ?? 50))
    if (query.offset) url.searchParams.set('offset', String(query.offset))
    if (query.region) url.searchParams.set('marketplace_id', this.mapRegion(query.region))

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    })

    if (!res.ok) {
      const err = await res.text()
      throw new Error(`eBay search failed: ${res.status} ${err}`)
    }

    const data = await res.json()
    const entries = (data.itemSummaries || []).map((item: any) => this.mapItem(item, query))

    return {
      entries,
      totalCount: data.totalItems ?? entries.length,
      hasMore: (data.totalItems ?? 0) > entries.length,
    }
  }

  async getById(sourceReference: string): Promise<PriceEntryInput | null> {
    try {
      const token = await this.getAccessToken()
      const endpoint = this.useSandbox
        ? `https://api.sandbox.ebay.com/buy/browse/v1/item/${sourceReference}`
        : `https://api.ebay.com/buy/browse/v1/item/${sourceReference}`

      const res = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      })

      if (!res.ok) return null
      const item = await res.json()
      return this.mapItem(item, {})
    } catch {
      return null
    }
  }

  private mapRegion(region: Region): string {
    const map: Record<string, string> = {
      PAL_ES: 'EBAY_ES', PAL_UK: 'EBAY_GB', PAL_FR: 'EBAY_FR',
      PAL_DE: 'EBAY_DE', PAL_IT: 'EBAY_IT', NTSC_U: 'EBAY_US',
      NTSC_J: 'EBAY_JP', REGION_FREE: 'EBAY_US', PAL_EU_MULTI: 'EBAY_ES',
      PAL_NL: 'EBAY_NL', NTSC_KR: 'EBAY_US', UNKNOWN: 'EBAY_US',
    }
    return map[region] || 'EBAY_ES'
  }

  private mapItem(item: any, query: ConnectorQuery): PriceEntryInput {
    const price = item.price ? Math.round(item.price.value * 100) : 0
    const shipping = item.shippingOptions?.[0]?.shippingCost?.value
      ? Math.round(item.shippingOptions[0].shippingCost.value * 100)
      : 0
    const condition = this.mapCondition(item.condition)
    const region = this.detectRegion(item)

    return {
      consoleVariantId: undefined,
      gameVariantId: undefined,
      accessoryKey: undefined,
      price,
      currency: item.price?.currency || 'EUR',
      priceType: PriceType.SOLD_PRICE,
      condition,
      region,
      subRegion: undefined,
      sourceSlug: this.slug,
      sourceUrl: item.itemWebUrl,
      sourceReference: item.itemId,
      saleDate: item.itemEndDate ? new Date(item.itemEndDate) : new Date(),
      isSold: true,
      saleFormat: item.buyingOptions?.includes('AUCTION') ? 'AUCTION' : 'BUY_IT_NOW',
      shippingCost: shipping,
      fees: Math.round(price * 0.128),
      lotSize: 1,
      lotDescription: item.title,
      confidence: 'HIGH',
      verified: true,
      notes: `eBay sold: ${item.title}`,
      importBatchId: `ebay-${Date.now()}`,
    }
  }

  private mapCondition(condition?: string): RetroCondition {
    if (!condition) return 'GOOD'
    const c = condition.toLowerCase()
    if (c.includes('new')) return 'MINT'
    if (c.includes('very good')) return 'EXCELLENT'
    if (c.includes('good')) return 'GOOD'
    if (c.includes('acceptable')) return 'FAIR'
    return 'GOOD'
  }

  private detectRegion(item: any): Region {
    const title = (item.title || '').toLowerCase()
    if (title.includes('pal') || title.includes('eur') || title.includes('europe')) return 'PAL_EU_MULTI'
    if (title.includes('ntsc') || title.includes('us') || title.includes('america')) return 'NTSC_U'
    if (title.includes('jpn') || title.includes('japan')) return 'NTSC_J'
    return 'UNKNOWN'
  }
}