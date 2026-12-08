import { BaseConnector } from './base'
import type { ConnectorQuery, ConnectorResult, ConnectorConfig, PriceEntryInput } from './types'
import { PriceType, RetroCondition, Region, SourceType } from '@prisma/client'

/**
 * Conector para RetroIndex.es
 * Guía de precios retro española con precios de referencia
 * NOTA: RetroIndex no tiene API pública oficial. Este es un placeholder para futura integración
 * si se llega a un acuerdo comercial o se publica una API oficial.
 */
export class RetroIndexConnector extends BaseConnector {
  readonly slug = 'retroindex'
  readonly name = 'RetroIndex'
  readonly type = SourceType.PRICE_GUIDE
  readonly rateLimit = { requests: 60, windowMs: 60 * 1000 } // 60 req/min

  private baseUrl = 'https://retroindex.es'

  constructor(config: ConnectorConfig) {
    super(config)
  }

  getConfig(): ConnectorConfig {
    return {
      slug: this.slug,
      name: this.name,
      type: this.type,
      baseUrl: this.baseUrl,
      requiresAuth: false,
      license: 'retroindex-commercial',
      isActive: false,
      enabled: false,
      rateLimit: this.rateLimit,
    }
  }

  async testConnection(): Promise<boolean> {
    return false // Deshabilitado hasta tener API oficial
  }

  async search(): Promise<{ entries: any[]; totalCount: number; hasMore: boolean }> {
    return { entries: [], totalCount: 0, hasMore: false }
  }

  async getById(): Promise<any | null> {
    return null
  }
}

export function createRetroIndexConnector(config: { apiKey?: string }): RetroIndexConnector {
  return new RetroIndexConnector({
    slug: 'retroindex',
    name: 'RetroIndex',
    type: 'PRICE_GUIDE',
    baseUrl: 'https://retroindex.es',
    requiresAuth: false,
    license: 'retroindex-commercial',
    isActive: false,
    enabled: false,
    rateLimit: { requests: 60, windowMs: 60 * 1000 },
  } as any)
}