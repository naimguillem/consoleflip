import { BaseConnector } from './base'
import type { ConnectorQuery, ConnectorResult, ConnectorConfig, PriceEntryInput } from './types'
import { PriceType, RetroCondition, Region, SourceType } from '@prisma/client'

/**
 * Conector para Wallapop
 * NOTA: Wallapop no tiene API pública oficial. Este conector está preparado
 * para cuando se tenga acceso autorizado o API oficial.
 * 
 * Actualmente Wallapop no ofrece API pública para desarrolladores.
 * El scraping no está permitido según sus Términos de Servicio.
 * 
 * Cuando esté disponible una API oficial, implementar aquí.
 */
export class WallapopConnector {
  readonly slug = 'wallapop'
  readonly name = 'Wallapop'
  readonly type = SourceType.MARKETPLACE_SOLD
  readonly rateLimit = { requests: 0, windowMs: 60 * 1000 }

  constructor() {}

  getConfig() {
    return {
      slug: 'wallapop',
      name: 'Wallapop',
      type: 'MARKETPLACE_SOLD',
      requiresAuth: false,
      license: 'wallapop-commercial',
      isActive: false,
      rateLimit: { requests: 0, windowMs: 60 * 1000 },
    }
  }

  async testConnection(): Promise<boolean> {
    return false
  }

  async search(): Promise<{ entries: any[]; totalCount: number; hasMore: boolean }> {
    return { entries: [], totalCount: 0, hasMore: false }
  }

  async getById(): Promise<any | null> {
    return null
  }
}

export function createWallapopConnector() {
  return {
    slug: 'wallapop',
    name: 'Wallapop',
    type: 'MARKETPLACE_SOLD',
    isActive: false,
    getConfig: () => ({
      slug: 'wallapop',
      name: 'Wallapop',
      type: 'MARKETPLACE_SOLD',
      requiresAuth: false,
      license: 'wallapop-commercial',
      isActive: false,
      rateLimit: { requests: 0, windowMs: 60 * 1000 },
    }),
  }
}