import { PriceConnector, ConnectorConfig, ConnectorQuery, ConnectorResult, SyncResult } from './types'
import { SourceType } from '@prisma/client'
import { CexConnector } from './cex'
import { EbayConnector } from './ebay'

/**
 * Registro central de conectores
 * Gestiona instancias, configuración y sincronización
 */
export class ConnectorRegistry {
  private connectors: Map<string, PriceConnector> = new Map()
  private configs: Map<string, ConnectorConfig> = new Map()

  constructor() {
    this.registerDefaults()
  }

  private registerDefaults(): void {
    this.register(new CexConnector({
      slug: 'cex-buyback',
      name: 'CeX Buyback',
      type: SourceType.BUYBACK_STORE,
      enabled: true,
      requiresAuth: false,
      license: 'internal-scraping',
      isActive: true,
      rateLimit: { requests: 30, windowMs: 60000 },
    }))
  }

  register(connector: PriceConnector): void {
    this.connectors.set(connector.slug, connector)
    this.configs.set(connector.slug, connector.getConfig())
    console.log(`[Registry] Registered connector: ${connector.slug} (${connector.name})`)
  }

  unregister(slug: string): void {
    this.connectors.delete(slug)
    this.configs.delete(slug)
  }

  get(slug: string): PriceConnector | undefined {
    return this.connectors.get(slug)
  }

  list(): PriceConnector[] {
    return Array.from(this.connectors.values())
  }

  getConfigs(): ConnectorConfig[] {
    return Array.from(this.configs.values())
  }

  async searchAll(query: ConnectorQuery): Promise<ConnectorResult> {
    const allEntries: ConnectorResult['entries'] = []
    let totalCount = 0
    let hasMore = false

    for (const connector of this.connectors.values()) {
      if (!connector.getConfig().isActive) continue
      try {
        const result = await connector.search(query)
        allEntries.push(...result.entries)
        totalCount += result.totalCount
        hasMore = hasMore || result.hasMore
      } catch (error) {
        console.error(`[Registry] Error searching in ${connector.slug}:`, error)
      }
    }
    const unique = this.deduplicate(allEntries)
    return { entries: unique, totalCount, hasMore }
  }

  async searchIn(slugs: string[], query: ConnectorQuery): Promise<ConnectorResult> {
    const allEntries: ConnectorResult['entries'] = []
    let totalCount = 0
    let hasMore = false

    for (const slug of slugs) {
      const connector = this.connectors.get(slug)
      if (!connector || !connector.getConfig().isActive) continue
      try {
        const result = await connector.search(query)
        allEntries.push(...result.entries)
        totalCount += result.totalCount
        hasMore = hasMore || result.hasMore
      } catch (error) {
        console.error(`[Registry] Error searching in ${slug}:`, error)
      }
    }
    const unique = this.deduplicate(allEntries)
    return { entries: unique, totalCount, hasMore }
  }

  async syncConnector(slug: string, query?: ConnectorQuery): Promise<SyncResult> {
    const connector = this.connectors.get(slug)
    if (!connector) {
      return { success: false, itemsProcessed: 0, itemsCreated: 0, itemsUpdated: 0, itemsSkipped: 0, itemsErrors: 1, errors: [`Connector ${slug} not found`], durationMs: 0 }
    }
    const startTime = Date.now()
    const errors: string[] = []
    let itemsProcessed = 0, itemsCreated = 0, itemsUpdated = 0, itemsSkipped = 0, itemsErrors = 0
    try {
      const result = await connector.search(query ?? { limit: 100 })
      itemsProcessed = result.entries.length
      itemsCreated = result.entries.length
    } catch (error) {
      errors.push(error instanceof Error ? error.message : 'Unknown error')
      itemsErrors = 1
    }
    return { success: errors.length === 0, itemsProcessed, itemsCreated, itemsUpdated, itemsSkipped, itemsErrors, errors, durationMs: Date.now() - startTime }
  }

  async syncAll(query?: ConnectorQuery): Promise<SyncResult> {
    const startTime = Date.now()
    const allErrors: string[] = []
    let totalProcessed = 0, totalCreated = 0, totalUpdated = 0, totalSkipped = 0, totalErrors = 0

    for (const connector of this.connectors.values()) {
      if (!connector.getConfig().isActive) continue
      const result = await this.syncConnector(connector.slug, query)
      totalProcessed += result.itemsProcessed
      totalCreated += result.itemsCreated
      totalUpdated += result.itemsUpdated
      totalSkipped += result.itemsSkipped
      totalErrors += result.itemsErrors
      allErrors.push(...result.errors)
    }
    return { success: allErrors.length === 0, itemsProcessed: totalProcessed, itemsCreated: totalCreated, itemsUpdated: totalUpdated, itemsSkipped: totalSkipped, itemsErrors: totalErrors, errors: allErrors, durationMs: Date.now() - startTime }
  }

  private deduplicate(entries: ConnectorResult['entries']): ConnectorResult['entries'] {
    const seen = new Set<string>()
    return entries.filter(entry => {
      const key = `${entry.sourceSlug}:${entry.sourceReference}:${entry.price}:${entry.condition}:${entry.region}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  }
}

export const connectorRegistry = new ConnectorRegistry()