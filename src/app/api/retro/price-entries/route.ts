import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { PriceType, RetroCondition, Region, SourceType, Confidence, PlatformFamily, SaleFormat } from '@prisma/client'

// Validation schemas
const priceEntrySchema = z.object({
  consoleVariantId: z.string().optional(),
  gameVariantId: z.string().optional(),
  accessoryType: z.string().optional(),
  accessoryPlatform: z.nativeEnum(PlatformFamily).optional(),
  price: z.number().int().positive(),
  currency: z.string().default('EUR'),
  priceType: z.nativeEnum(PriceType),
  condition: z.nativeEnum(RetroCondition),
  region: z.nativeEnum(Region),
  subRegion: z.string().optional(),
  sourceId: z.string(),
  sourceUrl: z.string().url().optional(),
  sourceReference: z.string().optional(),
  saleDate: z.string().datetime().optional(),
  isSold: z.boolean().default(false),
  saleFormat: z.nativeEnum(SaleFormat).optional(),
  shippingCost: z.number().int().optional(),
  fees: z.number().int().optional(),
  lotSize: z.number().int().default(1),
  lotDescription: z.string().optional(),
  confidence: z.nativeEnum(Confidence).default('MEDIUM'),
  verified: z.boolean().default(false),
  notes: z.string().optional(),
  importBatchId: z.string().optional(),
})

const priceEntryBulkSchema = z.object({
  entries: z.array(priceEntrySchema).min(1).max(500),
})

// GET /api/retro/price-entries - List price entries with filters
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const consoleVariantId = searchParams.get('consoleVariantId')
    const gameVariantId = searchParams.get('gameVariantId')
    const accessoryType = searchParams.get('accessoryType')
    const accessoryPlatform = searchParams.get('accessoryPlatform')
    const priceType = searchParams.get('priceType')
    const condition = searchParams.get('condition')
    const region = searchParams.get('region')
    const sourceId = searchParams.get('sourceId')
    const isSold = searchParams.get('isSold')
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')

    const where: any = {}
    if (consoleVariantId) where.consoleVariantId = consoleVariantId
    if (gameVariantId) where.gameVariantId = gameVariantId
    if (accessoryType) where.accessoryType = accessoryType
    if (accessoryPlatform) where.accessoryPlatform = accessoryPlatform
    if (priceType) where.priceType = priceType
    if (condition) where.condition = condition
    if (region) where.region = region
    if (sourceId) where.sourceId = sourceId
    if (isSold !== null) where.isSold = isSold === 'true'
    if (startDate || endDate) {
      where.saleDate = {}
      if (startDate) where.saleDate.gte = new Date(startDate)
      if (endDate) where.saleDate.lte = new Date(endDate)
    }

    const [entries, total] = await Promise.all([
      prisma.priceEntry.findMany({
        where,
        orderBy: { importedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          consoleVariant: {
            select: { id: true, variantName: true, color: true, consoleModel: { select: { commercialName: true, family: true } } },
          },
          gameVariant: {
            select: { id: true, condition: true, game: { select: { title: true, platformFamily: true } } },
          },
          source: { select: { id: true, slug: true, name: true } },
        },
      }),
      prisma.priceEntry.count({ where }),
    ])

    return NextResponse.json({ entries, total, page, limit, totalPages: Math.ceil(total / limit) })
  } catch (error) {
    console.error('Error fetching price entries:', error)
    return NextResponse.json({ error: 'Error al obtener entradas de precio' }, { status: 500 })
  }
}

// POST /api/retro/price-entries - Create single price entry
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Handle both single and bulk
    if (body.entries) {
      const validated = priceEntryBulkSchema.parse(body)
      const results = await prisma.$transaction(
        validated.entries.map((entry) =>
          prisma.priceEntry.create({
            data: {
              ...entry,
              saleDate: entry.saleDate ? new Date(entry.saleDate) : null,
            },
          })
        )
      )
      return NextResponse.json({ created: results.length }, { status: 201 })
    } else {
      const validated = priceEntrySchema.parse(body)
      const entry = await prisma.priceEntry.create({
        data: {
          ...validated,
          saleDate: validated.saleDate ? new Date(validated.saleDate) : null,
        },
      })
      return NextResponse.json(entry, { status: 201 })
    }
  } catch (error) {
    console.error('Error creating price entry:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Datos inválidos', details: error.issues }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al crear entrada de precio' }, { status: 500 })
  }
}