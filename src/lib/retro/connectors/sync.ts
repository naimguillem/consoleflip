import { prisma } from '@/lib/prisma'
import { connectorRegistry } from './registry'
import { PriceType, RetroCondition, Region, SourceType, Confidence } from '@prisma/client'

/**
 * Servicio de sincronización de precios
 * Orquesta la obtención de datos de conectores y su almacenamiento en BD
 */
export class PriceSyncService {
  private registry = connectorRegistry

  /**
   * Sincroniza precios desde un conector hacia la BD
   */
  async syncFromConnector(
    slug: string,
    query: any = { limit: 100 },
    options: {
      userId?: string
      batchSize?: number
      skipExisting?: boolean
      updateExisting?: boolean
    } = {}
  ) {
    const connector = connectorRegistry.get(slug)
    if (!connector) throw new Error(`Connector ${slug} not found`)

    const source = await this.ensurePriceSource(slug)
    let processed = 0, created = 0, updated = 0, skipped = 0, errors = 0
    const errorMessages: string[] = []

    try {
      const result = await connectorRegistry.searchIn([slug], { limit: 1000 })

      for (const entry of result.entries) {
        try {
          const result = await this.processEntry(entry, source.id, {
            skipExisting: options.skipExisting ?? false,
            updateExisting: options.updateExisting ?? true,
          })
          if (result === 'created') created++
          else if (result === 'updated') updated++
          else if (result === 'skipped') skipped++
          processed++
        } catch (error) {
          errors++
          errorMessages.push(error instanceof Error ? error.message : 'Unknown error')
        }
      }

      await prisma.priceSource.update({
        where: { slug },
        data: { lastSyncAt: new Date() },
      })

    } catch (error) {
      console.error(`[Sync] Error syncing ${slug}:`, error)
    }

    return {
      success: errors === 0,
      itemsProcessed: processed,
      itemsCreated: created,
      itemsUpdated: updated,
      itemsSkipped: skipped,
      itemsErrors: errors,
      errors: errorMessages,
      durationMs: 0,
    }
  }

  private async processEntry(
    entry: any,
    sourceId: string,
    options: { skipExisting?: boolean; updateExisting?: boolean }
  ): Promise<'created' | 'updated' | 'skipped'> {
    const existing = await prisma.priceEntry.findFirst({
      where: { sourceId, sourceReference: entry.sourceReference, priceType: entry.priceType },
    })

    if (existing) {
      if (!options.updateExisting) return 'skipped'
      await prisma.priceEntry.update({
        where: { id: existing.id },
        data: {
          price: entry.price,
          currency: entry.currency,
          condition: entry.condition,
          region: entry.region,
          sourceUrl: entry.sourceUrl,
          saleDate: entry.saleDate,
          isSold: entry.isSold,
          saleFormat: entry.saleFormat,
          shippingCost: entry.shippingCost,
          fees: entry.fees,
          lotSize: entry.lotSize,
          lotDescription: entry.lotDescription,
          confidence: entry.confidence,
          verified: entry.verified,
          notes: entry.notes,
        },
      })
      return 'updated'
    }

    await prisma.priceEntry.create({
      data: {
        sourceId,
        sourceReference: entry.sourceReference,
        price: entry.price,
        currency: entry.currency ?? 'EUR',
        priceType: entry.priceType,
        condition: entry.condition,
        region: entry.region,
        sourceUrl: entry.sourceUrl,
        saleDate: entry.saleDate,
        isSold: entry.isSold ?? false,
        saleFormat: entry.saleFormat,
        shippingCost: entry.shippingCost,
        fees: entry.fees,
        lotSize: entry.lotSize ?? 1,
        lotDescription: entry.lotDescription,
        confidence: entry.confidence ?? 'MEDIUM',
        verified: entry.verified ?? false,
        notes: entry.notes,
        importBatchId: entry.importBatchId,
        consoleVariantId: entry.consoleVariantId,
        gameVariantId: entry.gameVariantId,
        accessoryType: entry.accessoryType,
        accessoryPlatform: entry.accessoryPlatform,
      },
    })
    return 'created'
  }

  private async ensurePriceSource(slug: string) {
    const connector = connectorRegistry.get(slug)
    if (!connector) throw new Error(`Connector ${slug} not found`)

    const config = connector.getConfig()
    return prisma.priceSource.upsert({
      where: { slug },
      update: {
        name: config.name,
        type: config.type,
        baseUrl: config.baseUrl,
        requiresAuth: config.requiresAuth,
        license: config.license,
        isActive: config.isActive,
      },
      create: {
        slug,
        name: config.name,
        type: config.type,
        baseUrl: config.baseUrl,
        requiresAuth: config.requiresAuth,
        license: config.license,
        isActive: config.isActive,
      },
    })
  }

  async recalculateAggregatesForConnector(slug: string) {
    const entries = await prisma.priceEntry.findMany({
      where: { source: { slug } },
      select: {
        consoleVariantId: true,
        gameVariantId: true,
        accessoryType: true,
        accessoryPlatform: true,
        condition: true,
        region: true,
        price: true,
        priceType: true,
        isSold: true,
        saleDate: true,
      },
    })

    const groups = new Map<string, typeof entries>()
    for (const entry of entries) {
      const key = `${entry.consoleVariantId || ''}-${entry.gameVariantId || ''}-${entry.accessoryType || ''}-${entry.accessoryPlatform || ''}-${entry.condition}-${entry.region}`
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key)!.push(entry)
    }

    for (const [key, entries] of groups) {
      await this.recalculateAggregate(entries)
    }
  }

  private async recalculateAggregate(entries: any[]) {
    if (entries.length === 0) return

    const first = entries[0]
    const soldEntries = entries.filter(e => e.isSold && (e.priceType === 'SOLD_PRICE' || e.priceType === 'OFFER_ACCEPTED'))
    const listedEntries = entries.filter(e => !e.isSold && e.priceType === 'LISTED_PRICE')
    const buybackEntries = entries.filter(e => e.priceType === 'BUYBACK_PRICE' || e.priceType === 'TRADE_IN_PRICE')

    const soldPrices = soldEntries.map(e => e.price).sort((a, b) => a - b)
    const listedPrices = listedEntries.map(e => e.price).sort((a, b) => a - b)
    const buybackPrices = buybackEntries.map(e => e.price).sort((a, b) => a - b)

    const percentile = (arr: number[], p: number) => {
      if (arr.length === 0) return null
      const idx = (p / 100) * (arr.length - 1)
      const lo = Math.floor(idx)
      const hi = Math.ceil(idx)
      return Math.round(arr[lo] * (1 - (idx - lo)) + arr[hi] * (idx - lo))
    }

    const soldStats = {
      count: soldPrices.length,
      min: soldPrices[0] ?? null,
      max: soldPrices[soldPrices.length - 1] ?? null,
      median: percentile(soldPrices, 50),
      mean: soldPrices.length > 0 ? Math.round(soldPrices.reduce((a, b) => a + b, 0) / soldPrices.length) : null,
      p25: percentile(soldPrices, 25),
      p75: percentile(soldPrices, 75),
      stdDev: null,
    }
    const listedStats = {
      count: listedPrices.length,
      min: listedPrices[0] ?? null,
      max: listedPrices[listedPrices.length - 1] ?? null,
      median: percentile(listedPrices, 50),
      mean: listedPrices.length > 0 ? Math.round(listedPrices.reduce((a, b) => a + b, 0) / listedPrices.length) : null,
    }
    const buybackStats = {
      count: buybackPrices.length,
      min: buybackPrices[0] ?? null,
      max: buybackPrices[buybackPrices.length - 1] ?? null,
      median: percentile(buybackPrices, 50),
    }

    const lastSale = soldEntries.length > 0 ? new Date(Math.max(...soldEntries.map(e => e.saleDate?.getTime() ?? 0))) : null
    const lastListed = listedEntries.length > 0 ? new Date(Math.max(...listedEntries.map(e => e.saleDate?.getTime() ?? 0))) : null

    let confidence: any = 'LOW'
    if (soldStats.count >= 20) confidence = 'VERY_HIGH'
    else if (soldStats.count >= 10) confidence = 'HIGH'
    else if (soldStats.count >= 5) confidence = 'MEDIUM'
    else if (soldStats.count >= 3) confidence = 'LOW'

    const where: any = { condition: first.condition, region: first.region }
    if (first.consoleVariantId) where.consoleVariantId = first.consoleVariantId
    if (first.gameVariantId) where.gameVariantId = first.gameVariantId
    if (first.accessoryType && first.accessoryPlatform) {
      where.accessoryType = first.accessoryType
      where.accessoryPlatform = first.accessoryPlatform
    }

    // Use the appropriate unique field for upsert
    let uniqueWhere: any
    if (first.consoleVariantId) {
      uniqueWhere = { consoleVariantId: first.consoleVariantId }
    } else if (first.gameVariantId) {
      uniqueWhere = { gameVariantId: first.gameVariantId }
    } else if (first.accessoryType && first.accessoryPlatform) {
      uniqueWhere = { accessoryKey: `${first.accessoryType}:${first.accessoryPlatform}:${first.condition}:${first.region}` }
    } else {
      return // Can't determine unique key
    }

    await prisma.priceAggregate.upsert({
      where: uniqueWhere,
      create: {
        consoleVariantId: first.consoleVariantId,
        gameVariantId: first.gameVariantId,
        accessoryKey: first.accessoryType && first.accessoryPlatform ? `${first.accessoryType}:${first.accessoryPlatform}:${first.condition}:${first.region}` : undefined,
        condition: first.condition,
        region: first.region,
        subRegion: undefined,
        ...soldStats,
        ...listedStats,
        ...buybackStats,
        confidence,
        lastSaleDate: lastSale,
        lastListedDate: lastListed,
        dataQualityScore: Math.min(100, soldStats.count * 5 + listedStats.count * 2),
      },
      update: {
        ...soldStats,
        ...listedStats,
        ...buybackStats,
        confidence,
        lastSaleDate: lastSale,
        lastListedDate: lastListed,
        dataQualityScore: Math.min(100, soldStats.count * 5 + listedStats.count * 2),
        lastUpdated: new Date(),
      },
    })
  }
}

// Singleton
export const priceSyncService = new PriceSyncService()