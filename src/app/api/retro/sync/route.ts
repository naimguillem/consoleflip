import { NextRequest, NextResponse } from 'next/server'
import { connectorRegistry } from '@/lib/retro/connectors/registry'
import { priceSyncService } from '@/lib/retro/connectors/sync'
import { z } from 'zod'

// Validation schemas
const syncSchema = z.object({
  connectorSlugs: z.array(z.string()).optional(),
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

// POST /api/retro/sync - Trigger sync
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validated = syncSchema.parse(body)

    const { connectorSlugs, query, options } = validated
    const slugs = connectorSlugs || (await import('@/lib/retro/connectors/registry')).connectorRegistry.list().map(c => c.slug)

    if (slugs.length === 0) {
      return NextResponse.json({ error: 'No hay conectores para sincronizar' }, { status: 400 })
    }

    const results = []
    for (const slug of slugs) {
      try {
        const result = await (await import('@/lib/retro/connectors/sync')).priceSyncService.syncFromConnector(slug, query, options)
        results.push({ slug, ...result })
      } catch (error) {
        console.error(`[Sync] Error syncing ${slug}:`, error)
        results.push({
          slug,
          success: false,
          itemsProcessed: 0,
          itemsCreated: 0,
          itemsUpdated: 0,
          itemsSkipped: 0,
          itemsErrors: 1,
          errors: [error instanceof Error ? error.message : 'Unknown error'],
          durationMs: 0,
        })
      }
    }

    return NextResponse.json({ results })
  } catch (error) {
    console.error('Error triggering sync:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Datos inválidos', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al iniciar sincronización' }, { status: 500 })
  }
}

// GET /api/retro/sync - Get sync status/logs
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const sourceId = searchParams.get('sourceId')
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')

    const { prisma } = await import('@/lib/prisma')

    const where: any = {}
    if (sourceId) where.sourceId = sourceId

    const [logs, total] = await Promise.all([
      prisma.priceSyncLog.findMany({
        where,
        orderBy: { startedAt: 'desc' },
        skip: offset,
        take: limit,
        include: {
          source: { select: { slug: true, name: true } },
        },
      }),
      prisma.priceSyncLog.count({ where }),
    ])

    return NextResponse.json({ logs, total, limit, offset })
  } catch (error) {
    console.error('Error fetching sync logs:', error)
    return NextResponse.json({ error: 'Error al obtener logs de sincronización' }, { status: 500 })
  }
}