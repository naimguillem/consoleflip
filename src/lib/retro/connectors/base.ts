import { PriceConnector, ConnectorConfig, ConnectorQuery, ConnectorResult, PriceEntryInput } from './types'
import { PriceType, RetroCondition, Region, SourceType } from '@prisma/client'

/**
 * Clase base abstracta para conectores
 * Proporciona funcionalidad común: rate limiting, logging, validación
 */
export abstract class BaseConnector implements PriceConnector {
  abstract readonly slug: string
  abstract readonly name: string
  abstract readonly type: SourceType
  abstract readonly rateLimit: { requests: number; windowMs: number }

  protected config: ConnectorConfig
  private requestTimestamps: number[] = []

  constructor(config: ConnectorConfig) {
    this.config = config
  }

  getConfig(): ConnectorConfig {
    return this.config
  }

  /**
   * Rate limiting simple basado en timestamps
   */
  protected async checkRateLimit(): Promise<void> {
    const now = Date.now()
    const windowStart = now - this.rateLimit.windowMs
    this.requestTimestamps = this.requestTimestamps.filter(t => t > windowStart)

    if (this.requestTimestamps.length >= this.rateLimit.requests) {
      const oldest = this.requestTimestamps[0]
      const waitTime = oldest + this.rateLimit.windowMs - now
      if (waitTime > 0) {
        await new Promise(resolve => setTimeout(resolve, waitTime))
      }
    }
    this.requestTimestamps.push(now)
  }

  /**
   * Verifica conexión - por defecto intenta una búsqueda simple
   */
  async testConnection(): Promise<boolean> {
    try {
      const result = await this.search({ limit: 1 })
      return result.entries.length >= 0
    } catch {
      return false
    }
  }

  /**
   * Busca precios - debe ser implementado por cada conector
   */
  abstract search(query: ConnectorQuery): Promise<ConnectorResult>

  /**
   * Obtiene un precio por ID de la fuente
   */
  abstract getById(sourceReference: string): Promise<PriceEntryInput | null>

  /**
   * Normaliza condición de la fuente a RetroCondition
   */
  protected normalizeCondition(sourceCondition: string): 'MINT' | 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR' | 'FOR_PARTS' | 'SEALED' | 'CIB' | 'COMPLETE_NO_BOX' | 'CARTRIDGE_ONLY' | 'BOX_ONLY' | 'MANUAL_ONLY' | 'CASE_ONLY' {
    const normalized = sourceCondition.toUpperCase().trim()
    const mapping: Record<string, 'MINT' | 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR' | 'FOR_PARTS' | 'SEALED' | 'CIB' | 'COMPLETE_NO_BOX' | 'CARTRIDGE_ONLY' | 'BOX_ONLY' | 'MANUAL_ONLY' | 'CASE_ONLY'> = {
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

  /**
   * Normaliza región de la fuente a Region
   */
  protected normalizeRegion(sourceRegion: string): 'PAL_ES' | 'PAL_UK' | 'PAL_FR' | 'PAL_DE' | 'PAL_IT' | 'PAL_NL' | 'PAL_EU_MULTI' | 'NTSC_U' | 'NTSC_J' | 'NTSC_KR' | 'REGION_FREE' | 'UNKNOWN' {
    const normalized = sourceRegion.toUpperCase().trim()
    const mapping: Record<string, 'PAL_ES' | 'PAL_UK' | 'PAL_FR' | 'PAL_DE' | 'PAL_IT' | 'PAL_NL' | 'PAL_EU_MULTI' | 'NTSC_U' | 'NTSC_J' | 'NTSC_KR' | 'REGION_FREE' | 'UNKNOWN'> = {
      'ES': 'PAL_ES',
      'SPAIN': 'PAL_ES',
      'ESPAÑA': 'PAL_ES',
      'UK': 'PAL_UK',
      'UNITED KINGDOM': 'PAL_UK',
      'FR': 'PAL_FR',
      'FRANCE': 'PAL_FR',
      'DE': 'PAL_DE',
      'GERMANY': 'PAL_DE',
      'ALEMANIA': 'PAL_DE',
      'IT': 'PAL_IT',
      'ITALY': 'PAL_IT',
      'ITALIA': 'PAL_IT',
      'NL': 'PAL_NL',
      'NETHERLANDS': 'PAL_NL',
      'EU': 'PAL_EU_MULTI',
      'PAL': 'PAL_EU_MULTI',
      'US': 'NTSC_U',
      'USA': 'NTSC_U',
      'AMERICA': 'NTSC_U',
      'JP': 'NTSC_J',
      'JAPAN': 'NTSC_J',
      'KR': 'NTSC_KR',
      'KOREA': 'NTSC_KR',
      'FREE': 'REGION_FREE',
      'REGION FREE': 'REGION_FREE',
    }
    return normalized in mapping ? mapping[normalized] : 'UNKNOWN'
  }

  /**
   * Normaliza tipo de precio
   */
  protected normalizePriceType(sourceType: string): 'LISTED_PRICE' | 'SOLD_PRICE' | 'OFFER_ACCEPTED' | 'ASKING_PRICE' | 'BUYBACK_PRICE' | 'TRADE_IN_PRICE' | 'ESTIMATED_VALUE' {
    const normalized = sourceType.toUpperCase().trim()
    const mapping: Record<string, 'LISTED_PRICE' | 'SOLD_PRICE' | 'OFFER_ACCEPTED' | 'ASKING_PRICE' | 'BUYBACK_PRICE' | 'TRADE_IN_PRICE' | 'ESTIMATED_VALUE'> = {
      'SOLD': 'SOLD_PRICE',
      'VENTA': 'SOLD_PRICE',
      'SOLD PRICE': 'SOLD_PRICE',
      'LISTED': 'LISTED_PRICE',
      'ANUNCIADO': 'LISTED_PRICE',
      'ASKING': 'ASKING_PRICE',
      'BUYBACK': 'BUYBACK_PRICE',
      'RECOMPRA': 'BUYBACK_PRICE',
      'TRADE IN': 'TRADE_IN_PRICE',
      'CAMBIO': 'TRADE_IN_PRICE',
      'ESTIMATED': 'ESTIMATED_VALUE',
      'ESTIMADO': 'ESTIMATED_VALUE',
    }
    return normalized in mapping ? mapping[normalized] : 'LISTED_PRICE'
  }

  /**
   * Convierte precio a céntimos
   */
  protected toCents(price: number | string): number {
    if (typeof price === 'number') {
      return price < 1000 ? Math.round(price * 100) : Math.round(price)
    }
    const cleaned = price.replace(/[€$£,\s]/g, '').replace(',', '.')
    const num = parseFloat(cleaned)
    return isNaN(num) ? 0 : num < 1000 ? Math.round(num * 100) : Math.round(num)
  }

  /**
   * Crea entrada de precio normalizada
   */
  protected createEntry(partial: {
    consoleVariantId?: string
    gameVariantId?: string
    accessoryKey?: string
    price: number
    currency?: string
    priceType: 'LISTED_PRICE' | 'SOLD_PRICE' | 'OFFER_ACCEPTED' | 'ASKING_PRICE' | 'BUYBACK_PRICE' | 'TRADE_IN_PRICE' | 'ESTIMATED_VALUE'
    condition: 'MINT' | 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR' | 'FOR_PARTS' | 'SEALED' | 'CIB' | 'COMPLETE_NO_BOX' | 'CARTRIDGE_ONLY' | 'BOX_ONLY' | 'MANUAL_ONLY' | 'CASE_ONLY'
    region: 'PAL_ES' | 'PAL_UK' | 'PAL_FR' | 'PAL_DE' | 'PAL_IT' | 'PAL_NL' | 'PAL_EU_MULTI' | 'NTSC_U' | 'NTSC_J' | 'NTSC_KR' | 'REGION_FREE' | 'UNKNOWN'
    subRegion?: string
    sourceUrl?: string
    sourceReference: string
    saleDate?: Date
    isSold?: boolean
    saleFormat?: string
    shippingCost?: number
    fees?: number
    lotSize?: number
    lotDescription?: string
    confidence?: 'VERY_HIGH' | 'HIGH' | 'MEDIUM' | 'LOW' | 'VERY_LOW'
    verified?: boolean
    notes?: string
    importBatchId?: string
    consoleVariantId?: string
    gameVariantId?: string
    accessoryKey?: string
  }): {
    consoleVariantId?: string
    gameVariantId?: string
    accessoryKey?: string
    price: number
    currency: string
    priceType: 'LISTED_PRICE' | 'SOLD_PRICE' | 'OFFER_ACCEPTED' | 'ASKING_PRICE' | 'BUYBACK_PRICE' | 'TRADE_IN_PRICE' | 'ESTIMATED_VALUE'
    condition: 'MINT' | 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR' | 'FOR_PARTS' | 'SEALED' | 'CIB' | 'COMPLETE_NO_BOX' | 'CARTRIDGE_ONLY' | 'BOX_ONLY' | 'MANUAL_ONLY' | 'CASE_ONLY'
    region: 'PAL_ES' | 'PAL_UK' | 'PAL_FR' | 'PAL_DE' | 'PAL_IT' | 'PAL_NL' | 'PAL_EU_MULTI' | 'NTSC_U' | 'NTSC_J' | 'NTSC_KR' | 'REGION_FREE' | 'UNKNOWN'
    subRegion?: string
    sourceSlug: string
    sourceUrl?: string
    sourceReference: string
    saleDate?: Date
    isSold: boolean
    saleFormat?: string
    shippingCost?: number
    fees?: number
    lotSize: number
    lotDescription?: string
    confidence: 'VERY_HIGH' | 'HIGH' | 'MEDIUM' | 'LOW' | 'VERY_LOW'
    verified: boolean
    notes?: string
    importBatchId?: string
    consoleVariantId?: string
    gameVariantId?: string
    accessoryKey?: string
  } {
    return {
      consoleVariantId: partial.consoleVariantId,
      gameVariantId: partial.gameVariantId,
      accessoryKey: partial.accessoryKey,
      price: partial.price,
      currency: partial.currency ?? 'EUR',
      priceType: partial.priceType,
      condition: partial.condition,
      region: partial.region,
      subRegion: partial.subRegion,
      sourceSlug: this.slug,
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

  /**
   * Log genérico
   */
  protected log(level: 'info' | 'warn' | 'error', message: string, meta?: any): void {
    const timestamp = new Date().toISOString()
    console.log(`[${timestamp}] [${this.slug}] ${level.toUpperCase()}: ${message}`, meta ?? '')
  }
}