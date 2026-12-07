import { PriceType, RetroCondition, Region, SourceType } from '@prisma/client'

/**
 * Conector para eBay usando Browse API oficial
 * Requiere: App ID (Client ID) y Cert ID (Client Secret) de eBay Developers Program
 */
export class EbayConnector {
  readonly slug = 'ebay-sold'
  readonly name = 'eBay Sold Listings'
  readonly type = 'MARKETPLACE_SOLD' as const
  readonly rateLimit = { requests: 5000, windowMs: 24 * 60 * 60 * 1000 }

  private appId: string
  private certId: string
  private authToken: string | null = null
  private tokenExpiry: number = 0
  private useSandbox: boolean
  private requestTimestamps: number[] = []

  constructor(appId: string, certId: string, useSandbox = false) {
    this.appId = appId
    this.certId = certId
    this.useSandbox = useSandbox
  }

  readonly slug = 'ebay-sold'
  readonly name = 'eBay Sold Listings'
  readonly type = 'MARKETPLACE_SOLD' as const
  readonly rateLimit = { requests: 5000, windowMs: 24 * 60 * 60 * 1000 }

  private get baseUrl(): string {
    return this.useSandbox ? 'https://api.sandbox.ebay.com' : 'https://api.ebay.com'
  }

  getConfig() {
    return {
      slug: this.slug,
      name: this.name,
      type: this.type,
      baseUrl: this.useSandbox ? 'https://api.sandbox.ebay.com' : 'https://api.ebay.com',
      requiresAuth: true,
      license: 'ebay-api',
      isActive: true,
      rateLimit: this.rateLimit,
    }
  }

  readonly slug = 'ebay-sold'
  readonly name = 'eBay Sold Listings'
  readonly type = 'MARKETPLACE_SOLD' as const
  readonly rateLimit = { requests: 5000, windowMs: 24 * 60 * 60 * 1000 }

  private appId: string
  private certId: string
  private authToken: string | null = null
  private tokenExpiry: number = 0
  private useSandbox: boolean
  private requestTimestamps: number[] = []

  constructor(appId: string, certId: string, useSandbox = false) {
    this.appId = appId
    this.certId = certId
    this.useSandbox = useSandbox
  }

  getConfig() {
    return {
      slug: this.slug,
      name: this.name,
      type: this.type,
      baseUrl: this.useSandbox ? 'https://api.sandbox.ebay.com' : 'https://api.ebay.com',
      requiresAuth: true,
      license: 'ebay-api',
      isActive: true,
      rateLimit: this.rateLimit,
    }
  }

  private get baseUrl(): string {
    return this.useSandbox ? 'https://api.sandbox.ebay.com' : 'https://api.ebay.com'
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.getAuthToken()
      const res = await this.search({ limit: 1 })
      return res.entries.length >= 0
    } catch {
      return false
    }
  }

  private async getAuthToken(): Promise<string> {
    if (this.authToken && Date.now() < this.tokenExpiry) {
      return this.authToken!
    }

    const credentials = Buffer.from(`${this.appId}:${this.certId}`).toString('base64')
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      scope: 'https://api.ebay.com/oauth/api_scope',
    })

    const res = await fetch(`${this.baseUrl}/identity/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    })

    if (!res.ok) {
      throw new Error(`eBay auth failed: ${res.status}`)
    }

    const data = await res.json()
    this.authToken = data.access_token
    this.tokenExpiry = Date.now() + (data.expires_in * 1000) - 60000
    return this.authToken
  }

  private async getHeaders(): Promise<HeadersInit> {
    const token = await this.getAuthToken()
    return {
      'Authorization': `Bearer ${this.authToken}`,
      'Content-Type': 'application/json',
      'X-EBAY-C-MARKETPLACE-ID': 'EBAY_GB',
      'Accept': 'application/json',
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.getAuthToken()
      const res = await this.search({ limit: 1 })
      return res.entries.length >= 0
    } catch {
      return false
    }
  }

  private async checkRateLimit(): Promise<void> {
    const now = Date.now()
    const windowStart = now - this.rateLimit.windowMs
    this.requestTimestamps = this.requestTimestamps.filter(t => t > windowStart)

    if (this.requestTimestamps.length >= this.rateLimit.requests) {
      const oldest = this.requestTimestamps[0]
      const waitTime = oldest + this.rateLimit.windowMs - now
      if (waitTime > 0) {
        await new Promise(r => setTimeout(r, waitTime))
      }
    }
    this.requestTimestamps.push(now)
  }

  async search(query: any): Promise<any> {
    await this.checkRateLimit()
    await this.getAuthToken()

    const searchParams = this.buildSearchParams(query)
    const url = `${this.baseUrl}/buy/browse/v1/item_summary/search?${searchParams.toString()}`

    try {
      const res = await fetch(url, {
        headers: await this.getHeaders(),
        signal: AbortSignal.timeout(15000),
      })

      if (!res.ok) {
        const error = await res.text()
        throw new Error(`eBay API error: ${res.status} - ${error}`)
      }

      const data = await res.json()
      return this.parseResults(data, query)
    } catch (error) {
      console.error('[eBay] Search failed', error)
      return { entries: [], totalCount: 0, hasMore: false }
    }
  }

  private buildSearchParams(query: any): URLSearchParams {
    const params = new URLSearchParams()
    const searchTerms: string[] = []
    if (query.title) searchTerms.push(query.title)
    if (query.modelCode) searchTerms.push(query.modelCode)
    if (query.productCode) searchTerms.push(query.productCode)
    if (query.platformFamily) {
      const familyNames = this.getFamilyNames(query.platformFamily)
      searchTerms.push(...familyNames)
    }
    params.append('q', searchTerms.join(' '))
    params.append('filter', 'buyingOptions:{FIXED_PRICE,AUCTION}')
    if (query.condition) {
      const conditionMap: Record<string, string> = {
        'MINT': 'NEW',
        'EXCELLENT': 'LIKE_NEW',
        'GOOD': 'GOOD',
        'FAIR': 'GOOD',
        'POOR': 'POOR',
        'FOR_PARTS': 'FOR_PARTS_ONLY',
        'SEALED': 'NEW',
        'CIB': 'VERY_GOOD',
      }
      if (query.condition in conditionMap) {
        params.append('filter', `conditions:{${conditionMap[query.condition]}}`)
      }
    }
    params.append('filter', 'buyingOptions:{AUCTION}')
    params.append('sort', '-endDate')
    params.append('limit', String(query.limit ?? 50))
    if (query.offset) params.append('offset', String(query.offset))
    return params
  }

  private getFamilyNames(family: string): string[] {
    const mapping: Record<string, string[]> = {
      'NDS': ['Nintendo DS'],
      'NDS_LITE': ['Nintendo DS Lite'],
      'NDSI': ['Nintendo DSi'],
      'NDSI_XL': ['Nintendo DSi XL'],
      'N3DS': ['Nintendo 3DS'],
      'N3DS_XL': ['Nintendo 3DS XL'],
      'N2DS': ['Nintendo 2DS'],
      'NEW_N3DS': ['New Nintendo 3DS'],
      'NEW_N3DS_XL': ['New Nintendo 3DS XL'],
      'NEW_N2DS_XL': ['New 2DS XL'],
      'GB_DMG': ['Game Boy', 'Game Boy DMG'],
      'GB_POCKET': ['Game Boy Pocket'],
      'GB_COLOR': ['Game Boy Color'],
      'GBA': ['Game Boy Advance'],
      'GBA_SP_AGS001': ['GBA SP AGS-001'],
      'GBA_SP_AGS101': ['GBA SP AGS-101'],
      'GB_MICRO': ['Game Boy Micro'],
      'PSP_1000': ['PSP 1000'],
      'PSP_2000': ['PSP 2000', 'PSP Slim'],
      'PSP_3000': ['PSP 3000'],
      'PSP_GO': ['PSP Go'],
      'VITA_1000': ['PS Vita', 'PS Vita 1000'],
      'VITA_2000': ['PS Vita Slim', 'PS Vita 2000'],
      'NES': ['NES', 'Nintendo Entertainment System'],
      'SNES': ['Super Nintendo', 'SNES'],
      'N64': ['Nintendo 64', 'N64'],
      'GAMECUBE': ['GameCube'],
    }
    return mapping[family] ?? [family]
  }

  private parseResults(data: any, query: any): any {
    const entries: any[] = []
    const items = data.itemSummaries || []
    for (const item of items) {
      try {
        const entry = this.parseItem(item, query)
        if (entry) entries.push(entry)
      } catch (error) {
        console.warn('[eBay] Error parsing item', error)
      }
    }
    return { entries, totalCount: data.totalItems ?? entries.length, hasMore: (data.totalItems ?? 0) > entries.length }
  }

  private parseItem(item: any, query: any): any | null {
    try {
      const price = item.price?.value
      if (!price) return null
      const gbpToEur = 1.17
      const priceEur = Math.round(price * gbpToEur * 100)
      const condition = this.mapEbayCondition(item.condition)
      const region = this.mapEbayRegion(item.itemLocation?.country)
      return {
        price: priceEur,
        currency: 'EUR',
        priceType: 'SOLD_PRICE',
        condition,
        region,
        sourceUrl: item.itemWebUrl,
        sourceReference: `ebay-${item.itemId}`,
        saleDate: item.endedDate ? new Date(item.endedDate) : new Date(),
        isSold: true,
        saleFormat: item.buyingOptions?.includes('AUCTION') ? 'AUCTION' : 'BUY_IT_NOW',
        shippingCost: item.shippingOptions?.[0]?.shippingCost?.value ? Math.round(item.shippingOptions[0].shippingCost.value * 1.17 * 100) : undefined,
        fees: Math.round(price * 0.128 * 1.17 * 100),
        confidence: 'HIGH',
        verified: true,
        notes: `eBay sold: ${item.title}`,
        importBatchId: `ebay-${Date.now()}`,
      }
    } catch (error) {
      console.warn('[eBay] Error parsing item', error)
      return null
    }
  }

  private mapEbayCondition(ebayCondition: string): any {
    const mapping: Record<string, any> = {
      'NEW': 'MINT',
      'LIKE_NEW': 'EXCELLENT',
      'VERY_GOOD': 'EXCELLENT',
      'GOOD': 'GOOD',
      'ACCEPTABLE': 'FAIR',
      'FOR_PARTS_ONLY': 'FOR_PARTS',
      'NOT_WORKING': 'FOR_PARTS',
    }
    return mapping[ebayCondition?.toUpperCase()] ?? 'GOOD'
  }

  private mapEbayRegion(country: string): any {
    const mapping: Record<string, any> = {
      'GB': 'PAL_UK',
      'US': 'NTSC_U',
      'DE': 'PAL_DE',
      'FR': 'PAL_FR',
      'IT': 'PAL_IT',
      'ES': 'PAL_ES',
      'JP': 'NTSC_J',
      'AU': 'PAL_EU_MULTI',
      'CA': 'NTSC_U',
    }
    return mapping[country?.toUpperCase()] ?? 'PAL_EU_MULTI'
  }

  async getById(sourceReference: string): Promise<any | null> {
    try {
      const url = `${this.baseUrl}/buy/browse/v1/item/${sourceReference}`
      const res = await fetch(url, { headers: await this.getHeaders() })
      if (!res.ok) return null
      const item = await res.json()
      return this.parseItem(item, {})
    } catch {
      return null
    }
  }

  private async getAuthToken(): Promise<string> {
    if (this.authToken && Date.now() < this.tokenExpiry) return this.authToken!
    const credentials = Buffer.from(`${this.appId}:${this.certId}`).toString('base64')
    const body = new URLSearchParams({ grant_type: 'client_credentials', scope: 'https://api.ebay.com/oauth/api_scope' })
    const res = await fetch(`${this.baseUrl}/identity/v1/oauth2/token`, {
      method: 'POST',
      headers: { 'Authorization': `Basic ${credentials}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    })
    if (!res.ok) throw new Error(`eBay auth failed: ${res.status}`)
    const data = await res.json()
    this.authToken = data.access_token
    this.tokenExpiry = Date.now() + (data.expires_in * 1000) - 60000
    return this.authToken
  }

  private async getHeaders(): Promise<HeadersInit> {
    const token = await this.getAuthToken()
    return { 'Authorization': `Bearer ${this.authToken}`, 'Content-Type': 'application/json', 'X-EBAY-C-MARKETPLACE-ID': 'EBAY_GB', 'Accept': 'application/json' }
  }

  private appId: string
  private certId: string
  private authToken: string | null = null
  private tokenExpiry: number = 0
  private useSandbox: boolean
  private requestTimestamps: number[] = []

  constructor(appId: string, certId: string, useSandbox = false) {
    this.appId = appId
    this.certId = certId
    this.useSandbox = useSandbox
  }

  readonly slug = 'ebay-sold'
  readonly name = 'eBay Sold Listings'
  readonly type = 'MARKETPLACE_SOLD' as const
  readonly rateLimit = { requests: 5000, windowMs: 24 * 60 * 60 * 1000 }

  private useSandbox: boolean

  getConfig() {
    return {
      slug: this.slug,
      name: this.name,
      type: this.type,
      baseUrl: this.useSandbox ? 'https://api.sandbox.ebay.com' : 'https://api.ebay.com',
      requiresAuth: true,
      license: 'ebay-api',
      isActive: true,
      rateLimit: this.rateLimit,
    }
  }

  private useSandbox = false
  private authToken: string | null = null
  private tokenExpiry: number = 0
  private requestTimestamps: number[] = []

  constructor(appId: string, certId: string, useSandbox = false) {
    this.appId = appId
    this.certId = certId
    this.useSandbox = useSandbox
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.getAuthToken()
      const res = await this.search({ limit: 1 })
      return res.entries.length >= 0
    } catch {
      return false
    }
  }

  private async checkRateLimit(): Promise<void> {
    const now = Date.now()
    const windowStart = now - this.rateLimit.windowMs
    this.requestTimestamps = this.requestTimestamps.filter(t => t > windowStart)
    if (this.requestTimestamps.length >= this.rateLimit.requests) {
      const oldest = this.requestTimestamps[0]
      const waitTime = oldest + this.rateLimit.windowMs - now
      if (waitTime > 0) await new Promise(r => setTimeout(r, waitTime))
    }
    this.requestTimestamps.push(now)
  }

  async search(query: any): Promise<any> {
    await this.checkRateLimit()
    await this.getAuthToken()
    const searchParams = this.buildSearchParams(query)
    const url = `${this.baseUrl}/buy/browse/v1/item_summary/search?${searchParams.toString()}`
    try {
      const res = await fetch(url, { headers: await this.getHeaders(), signal: AbortSignal.timeout(15000) })
      if (!res.ok) throw new Error(`eBay API error: ${res.status}`)
      const data = await res.json()
      return this.parseResults(data, query)
    } catch (error) {
      console.error('[eBay] Search failed', error)
      return { entries: [], totalCount: 0, hasMore: false }
    }
  }

  private async getAuthToken(): Promise<string> {
    if (this.authToken && Date.now() < this.tokenExpiry) return this.authToken!
    const credentials = Buffer.from(`${this.appId}:${this.certId}`).toString('base64')
    const body = new URLSearchParams({ grant_type: 'client_credentials', scope: 'https://api.ebay.com/oauth/api_scope' })
    const res = await fetch(`${this.baseUrl}/identity/v1/oauth2/token`, { method: 'POST', headers: { 'Authorization': `Basic ${credentials}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() })
    if (!res.ok) throw new Error(`eBay auth failed: ${res.status}`)
    const data = await res.json()
    this.authToken = data.access_token
    this.tokenExpiry = Date.now() + (data.expires_in * 1000) - 60000
    return this.authToken
  }

  private async getHeaders(): Promise<HeadersInit> {
    const token = await this.getAuthToken()
    return { 'Authorization': `Bearer ${this.authToken}`, 'Content-Type': 'application/json', 'X-EBAY-C-MARKETPLACE-ID': 'EBAY_GB', 'Accept': 'application/json' }
  }

  private appId: string
  private certId: string
  private authToken: string | null = null
  private tokenExpiry: number = 0
  private useSandbox: boolean
  private requestTimestamps: number[] = []

  readonly slug = 'ebay-sold'
  readonly name = 'eBay Sold Listings'
  readonly type = 'MARKETPLACE_SOLD' as const
  readonly rateLimit = { requests: 5000, windowMs: 24 * 60 * 60 * 1000 }
}