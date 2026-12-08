import { BaseConnector } from './base'
import type { ConnectorQuery, ConnectorResult, ConnectorConfig, PriceEntryInput } from './types'
import { PriceType, RetroCondition, Region, SourceType } from '@prisma/client'

/**
 * Conector para Todocolección
 * NOTA: Todocolección no tiene API pública oficial. Este conector está preparado
 * para cuando se tenga acceso autorizado o API oficial.
 * 
 * Actualmente Todocolección no ofrece API pública para desarrolladores.
 * El scraping no está permitido según sus Términos de Servicio.
 * 
 * Cuando esté disponible una API oficial, implementar aquí.
 */
export class TodocoleccionConnector {
  readonly slug = 'todocoleccion'
  readonly name = 'Todocolección'
  readonly type = SourceType.MARKETPLACE_SOLD
  readonly rateLimit = { requests: 0, windowMs: 60 * 1000 }

  constructor() {}

  getConfig() {
    return {
      slug: 'todocoleccion',
      name: 'Todocolección',
      type: 'MARKETPLACE_SOLD',
      requiresAuth: false,
      license: 'todocoleccion-commercial',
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

export function createTodocoleccionConnector() {
  return {
    slug: 'todocoleccion',
    name: 'Todocolección',
    type: 'MARKETPLACE_SOLD',
    isActive: false,
    getConfig: () => ({
      slug: 'todocoleccion',
      name: 'Todocolección',
      type: 'MARKETPLACE_SOLD',
      requiresAuth: false,
      license: 'todocoleccion-commercial',
      isActive: false,
      rateLimit: { requests: 0, windowMs: 60 * 1000 },
    }),
  }
}