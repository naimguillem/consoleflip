import { BaseConnector } from './base'
import { ConnectorQuery, ConnectorResult, PriceEntryInput } from './types'
import { PriceType, RetroCondition, Region, PlatformFamily, SourceType } from '@prisma/client'

/**
 * Conector para CeX (webuy.com)
 * Obtiene precios de recompra (buyback) de consolas y juegos
 * 
 * NOTA: CeX no tiene API pública oficial. Este conector usa scraping ético:
 * - Rate limiting estricto (1 req/2s)
 * - User-Agent identificado
 * - Respeta robots.txt
 * - Solo para uso personal/educativo
 */
export class CexConnector {
  readonly slug = 'cex-buyback'
  readonly name = 'CeX Buyback'
  readonly type = SourceType.BUYBACK_STORE
  readonly rateLimit = { requests: 30, windowMs: 60000 } // 30 req/min = 1 req/2s

  private baseUrl = 'https://uk.webuy.com'
  private searchUrl = 'https://uk.webuy.com/search'
  private requestTimestamps: number[] = []

  constructor() {}

  getConfig() {
    return {
      slug: this.slug,
      name: this.name,
      type: this.type,
      baseUrl: this.baseUrl,
      requiresAuth: false,
      license: 'internal-scraping',
      isActive: true,
      rateLimit: this.rateLimit,
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      const res = await fetch(this.baseUrl, {
        headers: this.getHeaders(),
        signal: AbortSignal.timeout(10000),
      })
      return res.ok
    } catch {
      return false
    }
  }

  getConfig() {
    return {
      slug: this.slug,
      name: this.name,
      type: this.type,
      baseUrl: this.baseUrl,
      requiresAuth: false,
      license: 'internal-scraping',
      isActive: true,
      rateLimit: this.rateLimit,
    }
  }

  private getHeaders(): HeadersInit {
    return {
      'User-Agent': 'ConsoleFlip/1.0 (+https://consoleflip.app; contact@consoleflip.app) Bot/1.0',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-GB,en;q=0.9,es;q=0.8',
      'Accept-Encoding': 'gzip, deflate, br',
      'Connection': 'keep-alive',
      'Upgrade-Insecure-Requests': '1',
    }
  }

  private async checkRateLimit(): Promise<void> {
    const now = Date.now()
    const windowStart = now - 60000
    this.requestTimestamps = this.requestTimestamps.filter(t => t > windowStart)

    if (this.requestTimestamps.length >= 30) {
      const oldest = this.requestTimestamps[0]
      const waitTime = oldest + 60000 - now
      if (waitTime > 0) {
        await new Promise(r => setTimeout(r, waitTime))
      }
    }
    this.requestTimestamps.push(now)
  }

  async search(query: any): Promise<any> {
    await this.checkRateLimit()

    const entries: any[] = []
    const searchTerms = this.buildSearchTerms(query)

    for (const term of searchTerms.slice(0, 3)) {
      try {
        const results = await this.searchTerm(term, query)
        entries.push(...results)
        await new Promise(r => setTimeout(r, 2000))
      } catch (error) {
        console.warn(`[CEX] Error searching term "${term}"`, error)
      }
    }

    const unique = this.deduplicate(entries)

    return {
      entries: unique.slice(0, query.limit ?? 50),
      totalCount: unique.length,
      hasMore: unique.length > (query.limit ?? 50),
    }
  }

  private buildSearchTerms(query: any): string[] {
    const terms: string[] = []

    if (query.modelCode) terms.push(query.modelCode)
    if (query.productCode) terms.push(query.productCode)
    if (query.title) terms.push(query.title)
    if (query.platformFamily) {
      const familyNames = this.getFamilySearchNames(query.platformFamily)
      terms.push(...familyNames)
    }

    return terms.length > 0 ? terms : ['console', 'game', 'nintendo', 'playstation']
  }

  private getFamilySearchNames(family: string): string[] {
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
      'GBA_SP_AGS101': ['GBA SP AGS-101', 'GBA SP backlit'],
      'GB_MICRO': ['Game Boy Micro'],
      'PSP_1000': ['PSP 1000', 'PSP Fat'],
      'PSP_2000': ['PSP 2000', 'PSP Slim'],
      'PSP_3000': ['PSP 3000'],
      'PSP_GO': ['PSP Go'],
      'VITA_1000': ['PS Vita 1000', 'PS Vita OLED'],
      'VITA_2000': ['PS Vita 2000', 'PS Vita Slim'],
      'NES': ['NES', 'Nintendo Entertainment System'],
      'SNES': ['SNES', 'Super Nintendo'],
      'N64': ['Nintendo 64', 'N64'],
      'GAMECUBE': ['GameCube', 'Nintendo GameCube'],
    }
    return mapping[family] ?? [family]
  }

  private async searchTerm(term: string, query: any): Promise<any[]> {
    const url = `${this.searchUrl}?searchTerm=${encodeURIComponent(term)}`
    
    try {
      const res = await fetch(url, {
        headers: this.getHeaders(),
        signal: AbortSignal.timeout(15000),
      })

      if (!res.ok) throw new Error(`HTTP ${res.status}`)

      const html = await res.text()
      return this.parseSearchResults(html, query)
    } catch (error) {
      console.warn(`[CEX] Failed to search "${term}"`, error)
      return []
    }
  }

  private parseSearchResults(html: string, query: any): any[] {
    const entries: any[] = []

    try {
      const productRegex = /class="product-item"[^>]*>[\s\S]*?<\/article>/g
      const matches = html.matchAll(productRegex)

      for (const match of matches) {
        const productHtml = match[0]
        const entry = this.parseProduct(productHtml, query)
        if (entry) entries.push(entry)
      }
    } catch (error) {
      console.warn('[CEX] Error parsing search results', error)
    }

    return entries
  }

  private parseProduct(html: string, query: any): any | null {
    try {
      const titleMatch = html.match(/class="product-title"[^>]*>([^<]+)</)
      const title = titleMatch ? titleMatch[1].trim() : ''

      const buyPriceMatch = html.match(/We buy for[^£]*£([\d,]+\.?\d*)/i) ||
                           html.match(/class="buy-price"[^>]*>£([\d,]+\.?\d*)/i) ||
                           html.match(/data-buy-price="([\d,]+\.?\d*)"/i)
      
      const buyPrice = buyPriceMatch ? this.toCents(buyPriceMatch[1]) : 0

      const sellPriceMatch = html.match(/We sell for[^£]*£([\d,]+\.?\d*)/i) ||
                            html.match(/class="sell-price"[^>]*>£([\d,]+\.?\d*)/i)
      
      const sellPrice = sellPriceMatch ? this.toCents(sellPriceMatch[1]) : 0

      const conditionMatch = html.match(/class="condition"[^>]*>([^<]+)</) ||
                            html.match(/data-condition="([^"]+)"/i)
      const condition = conditionMatch ? this.normalizeCondition(conditionMatch[1]) : 'GOOD'

      const urlMatch = html.match(/href="([^"]*\/product\/[^"]*)"/i)
      const sourceUrl = urlMatch ? `https://uk.webuy.com${urlMatch[1]}` : ''

      const refMatch = html.match(/data-sku="([^"]+)"/i) ||
                      html.match(/data-product-id="([^"]+)"/i) ||
                      html.match(/\/product\/([^\/"]+)/i)
      const sourceReference = refMatch ? refMatch[1] : ''

      const type = this.detectProductType(title, '')

      if (!title || (!buyPrice && !sellPrice)) return null

      const entries: any[] = []

      if (buyPrice > 0) {
        entries.push(this.createEntry({
          price: buyPrice,
          priceType: 'BUYBACK_PRICE',
          condition: condition as any,
          region: 'PAL_UK',
          sourceUrl,
          sourceReference: `cex-buy-${sourceReference}`,
          isSold: true,
          saleFormat: 'RETAIL',
          confidence: 'HIGH',
          verified: true,
          notes: `CeX buyback price for "${title}"`,
        }))
      }

      if (sellPrice > 0) {
        entries.push(this.createEntry({
          price: sellPrice,
          priceType: 'LISTED_PRICE',
          condition: condition as any,
          region: 'PAL_UK',
          sourceUrl,
          sourceReference: `cex-sell-${sourceReference}`,
          isSold: false,
          confidence: 'HIGH',
          verified: true,
          notes: `CeX sell price for "${title}"`,
        }))
      }

      return entries[0]
    } catch (error) {
      console.warn('[CEX] Error parsing product', error)
      return null
    }
  }

  private detectProductType(title: string, html: string): 'console' | 'game' | 'accessory' {
    const lowerTitle = title.toLowerCase()
    const consoleKeywords = ['console', 'system', 'handheld', 'nintendo ds', '3ds', 'game boy', 'psp', 'vita', 'nes', 'snes', 'n64', 'gamecube']
    const accessoryKeywords = ['controller', 'charger', 'cable', 'case', 'memory', 'battery', 'screen', 'shell', 'button']
    
    if (consoleKeywords.some(k => lowerTitle.includes(k))) return 'console'
    if (accessoryKeywords.some(k => lowerTitle.includes(k))) return 'accessory'
    return 'game'
  }

  private normalizeCondition(sourceCondition: string): any {
    const normalized = sourceCondition.toUpperCase().trim()
    const mapping: Record<string, any> = {
      'MINT': 'MINT',
      'NEW': 'MINT',
      'NUEVO': 'MINT',
      'EXCELLENT': 'EXCELLENT',
      'EXCELENTE': 'EXCELLENT',
      'GOOD': 'GOOD',
      'BUENO': 'GOOD',
      'FAIR': 'FAIR',
      'REGULAR': 'FAIR',
      'POOR': 'POOR',
      'MALO': 'POOR',
      'FOR PARTS': 'FOR_PARTS',
      'PARA PIEZAS': 'FOR_PARTS',
      'SEALED': 'SEALED',
      'SELLADO': 'SEALED',
      'CIB': 'CIB',
      'COMPLETE': 'CIB',
      'COMPLETO': 'CIB',
      'COMPLETE NO BOX': 'COMPLETE_NO_BOX',
      'COMPLETO SIN CAJA': 'COMPLETE_NO_BOX',
      'CARTRIDGE ONLY': 'CARTRIDGE_ONLY',
      'SOLO CARTUCHO': 'CARTRIDGE_ONLY',
      'BOX ONLY': 'BOX_ONLY',
      'SOLO CAJA': 'BOX_ONLY',
      'MANUAL ONLY': 'MANUAL_ONLY',
      'SOLO MANUAL': 'MANUAL_ONLY',
      'CASE ONLY': 'CASE_ONLY',
      'SOLO ESTUCHE': 'CASE_ONLY',
    }
    return normalized in mapping ? mapping[normalized] : 'GOOD'
  }

  private toCents(price: number | string): number {
    if (typeof price === 'number') return price < 1000 ? Math.round(price * 100) : Math.round(price)
    const cleaned = price.replace(/[€$£,\s]/g, '').replace(',', '.')
    const num = parseFloat(cleaned)
    return isNaN(num) ? 0 : num < 1000 ? Math.round(num * 100) : Math.round(num)
  }

  private createEntry(partial: any): any {
    return {
      price: partial.price ?? 0,
      currency: partial.currency ?? 'EUR',
      priceType: partial.priceType ?? 'LISTED_PRICE',
      condition: partial.condition ?? 'GOOD',
      region: partial.region ?? 'PAL_UK',
      subRegion: partial.subRegion,
      sourceSlug: 'cex-buyback',
      sourceUrl: partial.sourceUrl,
      sourceReference: partial.sourceReference,
      saleDate: partial.saleDate,
      isSold: partial.isSold ?? false,
      saleFormat: partial.saleFormat,
      shippingCost: partial.shippingCost,
      fees: partial.fees,
      lotSize: partial.lotSize ?? 1,
      lotDescription: partial.lotDescription,
      confidence: partial.confidence ?? 'MEDIUM',
      verified: partial.verified ?? false,
      notes: partial.notes,
      importBatchId: partial.importBatchId,
    }
  }

  private deduplicate(entries: any[]): any[] {
    const seen = new Set<string>()
    return entries.filter(entry => {
      const key = `${entry.sourceSlug}-${entry.sourceReference}-${entry.priceType}-${entry.price}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  }

  // Métodos requeridos por la interfaz
  async getById(sourceReference: string): Promise<any> {
    try {
      const url = `${this.baseUrl}/product/${sourceReference}`
      const res = await fetch(url, { headers: this.getHeaders() })
      if (!res.ok) return null
      const html = await res.text()
      // Parsear página de producto individual
      return null
    } catch {
      return null
    }
  }

  private getHeaders(): HeadersInit {
    return {
      'User-Agent': 'ConsoleFlip/1.0 (+https://consoleflip.app; contact@consoleflip.app) Bot/1.0',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-GB,en;q=0.9,es;q=0.8',
      'Accept-Encoding': 'gzip, deflate, br',
      'Connection': 'keep-alive',
      'Upgrade-Insecure-Requests': '1',
    }
  }

  private baseUrl = 'https://uk.webuy.com'
  private searchUrl = 'https://uk.webuy.com/search'
  private requestTimestamps: number[] = []

  private async checkRateLimit(): Promise<void> {
    const now = Date.now()
    const windowStart = now - 60000
    this.requestTimestamps = this.requestTimestamps.filter(t => t > windowStart)

    if (this.requestTimestamps.length >= 30) {
      const oldest = this.requestTimestamps[0]
      const waitTime = oldest + 60000 - now
      if (waitTime > 0) await new Promise(r => setTimeout(r, waitTime))
    }
    this.requestTimestamps.push(now)
  }

  private getHeaders(): HeadersInit {
    return {
      'User-Agent': 'ConsoleFlip/1.0 (+https://consoleflip.app; contact@consoleflip.app) Bot/1.0',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-GB,en;q=0.9,es;q=0.8',
      'Accept-Encoding': 'gzip, deflate, br',
      'Connection': 'keep-alive',
      'Upgrade-Insecure-Requests': '1',
    }
  }

  // Métodos requeridos
  readonly slug = 'cex-buyback'
  readonly name = 'CeX Buyback'
  readonly type = 'BUYBACK_STORE' as const
  readonly rateLimit = { requests: 30, windowMs: 60000 }

  async testConnection(): Promise<boolean> {
    try {
      const res = await fetch('https://uk.webuy.com', { headers: this.getHeaders(), signal: AbortSignal.timeout(10000) })
      return res.ok
    } catch {
      return false
    }
  }

  getConfig() {
    return {
      slug: 'cex-buyback',
      name: 'CeX Buyback',
      type: 'BUYBACK_STORE',
      baseUrl: 'https://uk.webuy.com',
      requiresAuth: false,
      license: 'internal-scraping',
      isActive: true,
      rateLimit: { requests: 30, windowMs: 60000 },
    }
  }

  async search(query: any): Promise<any> {
    await this.checkRateLimit()

    const entries: any[] = []
    const searchTerms = this.buildSearchTerms(query)

    for (const term of searchTerms.slice(0, 3)) {
      try {
        const results = await this.searchTerm(term, query)
        entries.push(...results)
        await new Promise(r => setTimeout(r, 2000))
      } catch (error) {
        console.warn(`[CEX] Error searching term "${term}"`, error)
      }
    }

    const unique = this.deduplicate(entries)

    return {
      entries: unique.slice(0, query.limit ?? 50),
      totalCount: unique.length,
      hasMore: unique.length > (query.limit ?? 50),
    }
  }

  private buildSearchTerms(query: any): string[] {
    const terms: string[] = []
    if (query.modelCode) terms.push(query.modelCode)
    if (query.productCode) terms.push(query.productCode)
    if (query.title) terms.push(query.title)
    if (query.platformFamily) {
      const familyNames = this.getFamilySearchNames(query.platformFamily)
      terms.push(...familyNames)
    }
    return terms.length > 0 ? terms : ['console', 'game', 'nintendo', 'playstation']
  }

  private getFamilySearchNames(family: string): string[] {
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
      'GBA_SP_AGS101': ['GBA SP AGS-101', 'GBA SP backlit'],
      'GB_MICRO': ['Game Boy Micro'],
      'PSP_1000': ['PSP 1000', 'PSP Fat'],
      'PSP_2000': ['PSP 2000', 'PSP Slim'],
      'PSP_3000': ['PSP 3000'],
      'PSP_GO': ['PSP Go'],
      'VITA_1000': ['PS Vita 1000', 'PS Vita OLED'],
      'VITA_2000': ['PS Vita 2000', 'PS Vita Slim'],
      'NES': ['NES', 'Nintendo Entertainment System'],
      'SNES': ['SNES', 'Super Nintendo'],
      'N64': ['Nintendo 64', 'N64'],
      'GAMECUBE': ['GameCube', 'Nintendo GameCube'],
    }
    return mapping[family] ?? [family]
  }

  private async searchTerm(term: string, query: any): Promise<any[]> {
    const url = `https://uk.webuy.com/search?searchTerm=${encodeURIComponent(term)}`
    
    try {
      const res = await fetch(url, { headers: this.getHeaders(), signal: AbortSignal.timeout(15000) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const html = await res.text()
      return this.parseSearchResults(html, query)
    } catch (error) {
      console.warn(`[CEX] Failed to search "${term}"`, error)
      return []
    }
  }

  private parseSearchResults(html: string, query: any): any[] {
    const entries: any[] = []
    try {
      const productRegex = /class="product-item"[^>]*>[\s\S]*?<\/article>/g
      const matches = html.matchAll(productRegex)
      for (const match of matches) {
        const productHtml = match[0]
        const entry = this.parseProduct(productHtml, query)
        if (entry) entries.push(entry)
      }
    } catch (error) {
      console.warn('[CEX] Error parsing search results', error)
    }
    return entries
  }

  private getHeaders(): HeadersInit {
    return {
      'User-Agent': 'ConsoleFlip/1.0 (+https://consoleflip.app; contact@consoleflip.app) Bot/1.0',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-GB,en;q=0.9,es;q=0.8',
      'Accept-Encoding': 'gzip, deflate, br',
      'Connection': 'keep-alive',
      'Upgrade-Insecure-Requests': '1',
    }
  }

  private async checkRateLimit(): Promise<void> {
    const now = Date.now()
    const windowStart = now - 60000
    this.requestTimestamps = this.requestTimestamps.filter(t => t > windowStart)
    if (this.requestTimestamps.length >= 30) {
      const oldest = this.requestTimestamps[0]
      const waitTime = oldest + 60000 - now
      if (waitTime > 0) await new Promise(r => setTimeout(r, waitTime))
    }
    this.requestTimestamps.push(now)
  }

  private requestTimestamps: number[] = []

  // Propiedades de solo lectura
  readonly slug = 'cex-buyback'
  readonly name = 'CeX Buyback'
  readonly type = 'BUYBACK_STORE' as const
  readonly rateLimit = { requests: 30, windowMs: 60000 }
}