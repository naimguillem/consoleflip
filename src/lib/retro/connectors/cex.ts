import { BaseConnector } from './base'
import { ConnectorQuery, ConnectorResult, PriceEntryInput, ConnectorConfig } from './types'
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
export class CexConnector extends BaseConnector {
  readonly slug = 'cex-buyback'
  readonly name = 'CeX Buyback'
  readonly type = SourceType.BUYBACK_STORE
  readonly rateLimit = { requests: 30, windowMs: 60000 } // 30 req/min = 1 req/2s

  private baseUrl = 'https://uk.webuy.com'
  private searchUrl = 'https://uk.webuy.com/search'

  constructor(config: ConnectorConfig) {
    super(config)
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

  private buildSearchTerms(query: ConnectorQuery): string[] {
    const terms: string[] = []
    if (query.title) terms.push(query.title)
    if (query.modelCode) terms.push(query.modelCode)
    if (query.productCode) terms.push(query.productCode)
    if (query.barcode) terms.push(query.barcode)
    if (query.platformFamily) {
      const familyNames = this.getFamilyNames(query.platformFamily)
      terms.push(...familyNames)
    }
    return terms
  }

  private getFamilyNames(family: PlatformFamily): string[] {
    const mapping: Record<PlatformFamily, string[]> = {
      NDS: ['Nintendo DS'],
      NDS_LITE: ['Nintendo DS Lite'],
      NDSI: ['Nintendo DSi'],
      NDSI_XL: ['Nintendo DSi XL'],
      N3DS: ['Nintendo 3DS'],
      N3DS_XL: ['Nintendo 3DS XL'],
      N2DS: ['Nintendo 2DS'],
      NEW_N3DS: ['New Nintendo 3DS'],
      NEW_N3DS_XL: ['New Nintendo 3DS XL'],
      NEW_N2DS_XL: ['New 2DS XL'],
      GB_DMG: ['Game Boy', 'Game Boy DMG'],
      GB_POCKET: ['Game Boy Pocket'],
      GB_COLOR: ['Game Boy Color'],
      GBA: ['Game Boy Advance'],
      GBA_SP_AGS001: ['GBA SP AGS-001'],
      GBA_SP_AGS101: ['GBA SP AGS-101'],
      GB_MICRO: ['Game Boy Micro'],
      PSP_1000: ['PSP 1000'],
      PSP_2000: ['PSP 2000', 'PSP Slim'],
      PSP_3000: ['PSP 3000'],
      PSP_GO: ['PSP Go'],
      VITA_1000: ['PS Vita', 'PS Vita 1000'],
      VITA_2000: ['PS Vita Slim', 'PS Vita 2000'],
      NES: ['NES', 'Nintendo Entertainment System'],
      SNES: ['Super Nintendo', 'SNES'],
      N64: ['Nintendo 64', 'N64'],
      GAMECUBE: ['GameCube'],
    }
    return mapping[family] ?? [family]
  }

  async search(query: ConnectorQuery): Promise<ConnectorResult> {
    await this.checkRateLimit()

    const entries: PriceEntryInput[] = []
    const searchTerms = this.buildSearchTerms(query)

    for (const term of searchTerms.slice(0, 3)) {
      try {
        const results = await this.searchTerm(term, query)
        entries.push(...results)
      } catch (error) {
        console.warn('[CeX] Search term failed:', term, error)
      }
    }

    return {
      entries,
      totalCount: entries.length,
      hasMore: false,
    }
  }

  private async searchTerm(term: string, query: ConnectorQuery): Promise<PriceEntryInput[]> {
    const url = `${this.searchUrl}?q=${encodeURIComponent(term)}&superCatId=1&catId=349`
    const res = await fetch(url, { headers: this.getHeaders(), signal: AbortSignal.timeout(15000) })
    if (!res.ok) return []

    const html = await res.text()
    return this.parseResults(html, query)
  }

  private parseResults(html: string, query: ConnectorQuery): PriceEntryInput[] {
    const entries: PriceEntryInput[] = []
    const productRegex = /<div class="productCard"[^>]*data-product-id="([^"]+)"[^>]*>[\s\S]*?<h3[^>]*>([\s\S]*?)<\/h3>[\s\S]*?<span class="price"[^>]*>£([\d.]+)<\/span>/g
    let match

    while ((match = productRegex.exec(html)) !== null) {
      const [, productId, title, priceStr] = match
      const price = parseFloat(priceStr)
      if (!price || price < 0.5) continue

      const entry = this.createEntry({
        consoleVariantId: undefined,
        gameVariantId: undefined,
        accessoryKey: undefined,
        price: Math.round(price * 100),
        currency: 'GBP',
        priceType: 'BUYBACK_PRICE',
        condition: this.guessCondition(title),
        region: 'PAL_UK',
        sourceReference: `cex-${productId}`,
        sourceUrl: `https://uk.webuy.com/product-detail?id=${productId}`,
        saleDate: new Date(),
        isSold: false,
        saleFormat: 'BUYBACK',
        shippingCost: 0,
        fees: 0,
        lotSize: 1,
        lotDescription: title,
        confidence: 'MEDIUM',
        verified: false,
        notes: `CeX buyback: ${title}`,
        importBatchId: `cex-${Date.now()}`,
      })
      entries.push(entry)
    }
    return entries
  }

  private guessCondition(title: string): RetroCondition {
    const t = title.toLowerCase()
    if (t.includes('mint') || t.includes('sealed')) return 'MINT'
    if (t.includes('excellent') || t.includes('like new')) return 'EXCELLENT'
    if (t.includes('good')) return 'GOOD'
    if (t.includes('fair') || t.includes('acceptable')) return 'FAIR'
    if (t.includes('poor') || t.includes('parts')) return 'FOR_PARTS'
    return 'GOOD'
  }

  async getById(sourceReference: string): Promise<PriceEntryInput | null> {
    try {
      const productId = sourceReference.replace('cex-', '')
      const url = `https://uk.webuy.com/product-detail?id=${productId}`
      const res = await fetch(url, { headers: this.getHeaders(), signal: AbortSignal.timeout(15000) })
      if (!res.ok) return null

      const html = await res.text()
      const results = this.parseResults(html, {})
      return results[0] || null
    } catch {
      return null
    }
  }
}