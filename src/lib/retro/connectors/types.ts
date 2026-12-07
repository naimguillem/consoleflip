import { PriceType, RetroCondition, Region, PlatformFamily, SourceType } from '@prisma/client'

/**
 * Entrada de precio normalizada para importar
 */
export interface PriceEntryInput {
  // Identificación del producto
  consoleVariantId?: string
  gameVariantId?: string
  accessoryKey?: string  // "charger:GBA:PAL_ES"

  // Datos de precio
  price: number  // en céntimos EUR
  currency: string  // default "EUR"

  // Tipo y metadatos
  priceType: PriceType
  condition: RetroCondition
  region: Region
  subRegion?: string

  // Fuente
  sourceSlug: string
  sourceUrl?: string
  sourceReference?: string  // ID interno de la fuente

  // Contexto de venta
  saleDate?: Date
  isSold: boolean
  saleFormat?: string

  // Costes conocidos
  shippingCost?: number
  fees?: number
  lotSize?: number
  lotDescription?: string

  // Calidad
  confidence?: 'VERY_HIGH' | 'HIGH' | 'MEDIUM' | 'LOW' | 'VERY_LOW'
  verified?: boolean
  notes?: string

  // Importación
  importBatchId?: string
}

/**
 * Query para buscar precios en conectores
 */
export interface ConnectorQuery {
  platformFamily?: PlatformFamily
  modelCode?: string
  productCode?: string
  barcode?: string
  title?: string
  condition?: RetroCondition
  region?: Region
  priceType?: PriceType
  limit?: number
  offset?: number
}

/**
 * Resultado de búsqueda de un conector
 */
export interface ConnectorResult {
  entries: PriceEntryInput[]
  totalCount: number
  hasMore: boolean
  nextCursor?: string
}

/**
 * Configuración de un conector
 */
export interface ConnectorConfig {
  slug: string
  name: string
  type: SourceType
  baseUrl?: string
  apiKey?: string
  rateLimit?: { requests: number; windowMs: number }
  enabled: boolean
  requiresAuth: boolean
  license: string
  isActive: boolean
  config?: Record<string, any>
}

/**
 * Interfaz base para todos los conectores
 */
export interface PriceConnector {
  readonly slug: string
  readonly name: string
  readonly type: SourceType
  readonly rateLimit: { requests: number; windowMs: number }

  /** Verifica si el conector está disponible */
  testConnection(): Promise<boolean>

  /** Busca precios según query */
  search(query: ConnectorQuery): Promise<ConnectorResult>

  /** Obtiene un precio específico por ID de la fuente */
  getById(sourceReference: string): Promise<PriceEntryInput | null>

  /** Obtiene la configuración del conector */
  getConfig(): ConnectorConfig
}

/**
 * Resultado de sincronización
 */
export interface SyncResult {
  success: boolean
  itemsProcessed: number
  itemsCreated: number
  itemsUpdated: number
  itemsSkipped: number
  itemsErrors: number
  errors: string[]
  durationMs: number
}