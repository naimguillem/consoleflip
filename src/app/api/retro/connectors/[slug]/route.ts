import { NextRequest, NextResponse } from 'next/server'
import { connectorRegistry } from '@/lib/retro/connectors/registry'
import { z } from 'zod'

// GET /api/retro/connectors/[slug] - Get connector details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params
    const connector = connectorRegistry.get(slug)

    if (!connector) {
      return NextResponse.json({ error: 'Conector no encontrado' }, { status: 404 })
    }

    const config = connector.getConfig()
    const logs = await (await import('@/lib/prisma')).prisma.priceSyncLog.findMany({
      where: { source: { slug } },
      orderBy: { startedAt: 'desc' },
      take: 10,
    })

    return NextResponse.json({
      slug: connector.slug,
      name: connector.name,
      type: connector.type,
      rateLimit: connector.rateLimit,
      config: {
        baseUrl: connector.getConfig().baseUrl,
        requiresAuth: connector.getConfig().requiresAuth,
        license: connector.getConfig().license,
        isActive: connector.getConfig().isActive,
      },
      recentSyncs: logs.map(log => ({
        id: log.id,
        startedAt: log.startedAt,
        finishedAt: log.finishedAt,
        status: log.status,
        itemsProcessed: log.itemsProcessed,
        itemsCreated: log.itemsCreated,
        itemsUpdated: log.itemsUpdated,
        itemsSkipped: log.itemsSkipped,
        itemsErrors: log.itemsErrors,
        errorLog: log.errorLog,
      })),
    })
  } catch (error) {
    console.error('Error fetching connector:', error)
    return NextResponse.json({ error: 'Error al obtener conector' }, { status: 500 })
  }
}

// POST /api/retro/connectors/[slug]/sync - Trigger sync for specific connector
const syncSchema = z.object({
  query: z.object({
    platformFamily: z.string().optional(),
    modelCode: z.string().optional(),
    productCode: z.string().optional(),
    title: z.string().optional(),
    condition: z.string().optional(),
    region: z.string().optional(),
    priceType: z.string().optional(),
    limit: z.number().int().positive().max(500).optional(),
    offset: z.number().int().nonnegative().optional(),
  }).optional(),
  options: z.object({
    userId: z.string().optional(),
    batchSize: z.number().int().positive().max(500).optional(),
    skipExisting: z.boolean().optional(),
    updateExisting: z.boolean().optional(),
  }).optional(),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params
    const connector = connectorRegistry.get(slug)

    if (!connector) {
      return NextResponse.json({ error: 'Conector no encontrado' }, { status: 404 })
    }

    const body = await request.json()
    const validated = z.object({
      query: z.object({
        platformFamily: z.string().optional(),
        modelCode: z.string().optional(),
        productCode: z.string().optional(),
        title: z.string().optional(),
        condition: z.string().optional(),
        region: z.string().optional(),
        priceType: z.string().optional(),
        limit: z.number().int().positive().max(500).optional(),
        offset: z.number().int().nonnegative().optional(),
      }).optional(),
      options: z.object({
        userId: z.string().optional(),
        batchSize: z.number().int().positive().max(500).optional(),
        skipExisting: z.boolean().optional(),
        updateExisting: z.boolean().optional(),
      }).optional(),
    }).parse(body)

    const result = await (await import('@/lib/retro/connectors/sync')).priceSyncService.syncFromConnector(slug, validated.query, validated.options)

    return NextResponse.json(result)
  } catch (error) {
    console.error('Error syncing connector:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Datos inválidos', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al sincronizar conector' }, { status: 500 })
  }
}