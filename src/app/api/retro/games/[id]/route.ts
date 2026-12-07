import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { RetroCondition, Region, MediaType, Completeness } from '@prisma/client'

const gameUpdateSchema = z.object({
  title: z.string().min(1).optional(),
  platformFamily: z.string().optional(),
  productCode: z.string().optional(),
  barcode: z.string().optional(),
  developer: z.string().optional(),
  publisher: z.string().optional(),
  genre: z.string().optional(),
  players: z.number().int().positive().optional(),
  releaseDate: z.string().datetime().optional().nullable(),
  edition: z.string().optional(),
  variant: z.string().optional(),
  region: z.string().optional(),
  subRegion: z.string().optional(),
  languages: z.array(z.string()).optional(),
  mediaType: z.string().optional(),
  description: z.string().optional(),
  imageUrl: z.string().url().optional().nullable(),
  imageBackUrl: z.string().url().optional().nullable(),
  imageCartUrl: z.string().url().optional().nullable(),
  imageCredit: z.string().optional(),
})

// GET /api/retro/games/[id] - Get single game
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const game = await prisma.game.findUnique({
      where: { id },
      include: {
        variants: {
          orderBy: { condition: 'asc' },
          include: {
            _count: { select: { priceEntries: true, priceAggregates: true } },
          },
        },
        _count: { select: { variants: true, priceEntries: true, priceAggregates: true } },
      },
    })

    if (!game) {
      return NextResponse.json({ error: 'Juego no encontrado' }, { status: 404 })
    }

    return NextResponse.json(game)
  } catch (error) {
    console.error('Error fetching game:', error)
    return NextResponse.json({ error: 'Error al obtener juego' }, { status: 500 })
  }
}

// PUT /api/retro/games/[id] - Update game
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json()
    const validated = gameUpdateSchema.parse(body)

    const updateData: any = { ...validated }
    if (validated.releaseDate) updateData.releaseDate = new Date(validated.releaseDate)
    if (validated.title) {
      updateData.normalizedTitle = validated.title
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s]/g, '')
        .trim()
    }

    const game = await prisma.game.update({
      where: { id },
      data: updateData,
    })

    return NextResponse.json(game)
  } catch (error) {
    console.error('Error updating game:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Datos inválidos', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al actualizar juego' }, { status: 500 })
  }
}

// DELETE /api/retro/games/[id] - Delete game
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const counts = await prisma.game.findUnique({
      where: { id },
      select: { _count: { select: { variants: true, priceEntries: true } } },
    })

    if (!counts) {
      return NextResponse.json({ error: 'Juego no encontrado' }, { status: 404 })
    }

    if (counts._count.variants > 0 || counts._count.priceEntries > 0) {
      return NextResponse.json(
        { error: 'No se puede eliminar: tiene variantes o precios asociados' },
        { status: 400 }
      )
    }

    await prisma.game.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting game:', error)
    return NextResponse.json({ error: 'Error al eliminar juego' }, { status: 500 })
  }
}