import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { RetroCondition, Region, Completeness } from '@prisma/client'

const gameVariantSchema = z.object({
  condition: z.nativeEnum(RetroCondition),
  completeness: z.nativeEnum(Completeness).default('UNKNOWN'),
  includedItems: z.array(z.string()).optional(),
  missingItems: z.array(z.string()).optional(),
  region: z.nativeEnum(Region).default('PAL_ES'),
  subRegion: z.string().optional(),
  languages: z.array(z.string()).optional(),
  boxVariant: z.string().optional(),
  sealType: z.string().optional(),
  cartLabel: z.string().optional(),
  notes: z.string().optional(),
})

// GET /api/retro/games/[id]/variants - List variants for a game
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const { searchParams } = new URL(request.url)
    const condition = searchParams.get('condition')
    const region = searchParams.get('region')

    const where: any = { gameId: id }
    if (condition) where.condition = condition
    if (region) where.region = region

    const variants = await prisma.gameVariant.findMany({
      where,
      orderBy: [{ condition: 'asc' }, { region: 'asc' }],
      include: {
        _count: { select: { priceEntries: true, priceAggregates: true } },
        priceAggregates: true,
      },
    })

    return NextResponse.json(variants)
  } catch (error) {
    console.error('Error fetching game variants:', error)
    return NextResponse.json({ error: 'Error al obtener variantes' }, { status: 500 })
  }
}

// POST /api/retro/games/[id]/variants - Create new variant
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json()
    const validated = gameVariantSchema.parse(body)

    // Check game exists
    const game = await prisma.game.findUnique({ where: { id } })
    if (!game) {
      return NextResponse.json({ error: 'Juego no encontrado' }, { status: 404 })
    }

    // Check uniqueness
    const existing = await prisma.gameVariant.findFirst({
      where: {
        gameId: id,
        condition: validated.condition,
        region: validated.region,
        subRegion: validated.subRegion || null,
        boxVariant: validated.boxVariant || null,
      },
    })
    if (existing) {
      return NextResponse.json({ error: 'Esta variante ya existe' }, { status: 400 })
    }

    const variant = await prisma.gameVariant.create({
      data: {
        ...validated,
        gameId: id,
        includedItems: validated.includedItems || [],
        missingItems: validated.missingItems || [],
        languages: validated.languages || [],
      },
    })

    return NextResponse.json(variant, { status: 201 })
  } catch (error) {
    console.error('Error creating game variant:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Datos inválidos', details: error.issues }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al crear variante' }, { status: 500 })
  }
}