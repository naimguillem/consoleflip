import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { recalculateAllAggregates } from '@/lib/retro/valuation'

// GET /api/retro/aggregates - List price aggregates
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const consoleVariantId = searchParams.get('consoleVariantId')
    const gameVariantId = searchParams.get('gameVariantId')
    const accessoryKey = searchParams.get('accessoryKey')
    const condition = searchParams.get('condition')
    const region = searchParams.get('region')
    const confidence = searchParams.get('confidence')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')

    const where: any = {}
    if (consoleVariantId) where.consoleVariantId = consoleVariantId
    if (gameVariantId) where.gameVariantId = gameVariantId
    if (accessoryKey) where.accessoryKey = accessoryKey
    if (condition) where.condition = condition
    if (region) where.region = region
    if (confidence) where.confidence = confidence

    const [aggregates, total] = await Promise.all([
      prisma.priceAggregate.findMany({
        where,
        orderBy: { lastUpdated: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          consoleVariant: {
            select: { id: true, variantName: true, consoleModel: { select: { commercialName: true, family: true } } },
          },
          gameVariant: {
            select: { id: true, condition: true, game: { select: { title: true, platformFamily: true } } },
          },
        },
      }),
      prisma.priceAggregate.count({ where }),
    ])

    return NextResponse.json({ aggregates, total, page, limit, totalPages: Math.ceil(total / limit) })
  } catch (error) {
    console.error('Error fetching aggregates:', error)
    return NextResponse.json({ error: 'Error al obtener agregados' }, { status: 500 })
  }
}

// POST /api/retro/aggregates/recalculate - Trigger full recalculation
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const { consoleVariantId, gameVariantId, accessoryKey } = body

    if (consoleVariantId || gameVariantId || accessoryKey) {
      // Recalculate specific aggregate
      // TODO: Implement single recalculation
      return NextResponse.json({ error: 'Recálculo individual no implementado aún' }, { status: 501 })
    } else {
      // Full recalculation (run in background)
      recalculateAllAggregates().catch(console.error)
      return NextResponse.json({ message: 'Recálculo completo iniciado en segundo plano' })
    }
  } catch (error) {
    console.error('Error recalculating aggregates:', error)
    return NextResponse.json({ error: 'Error recalculando agregados' }, { status: 500 })
  }
}