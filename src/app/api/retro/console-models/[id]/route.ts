import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const consoleModelUpdateSchema = z.object({
  family: z.string().optional(),
  commercialName: z.string().min(1).optional(),
  modelCode: z.string().optional(),
  manufacturer: z.string().optional(),
  screenType: z.string().optional(),
  screenSize: z.string().optional(),
  hasBacklight: z.boolean().optional(),
  hasFrontlight: z.boolean().optional(),
  resolution: z.string().optional(),
  cpu: z.string().optional(),
  ram: z.string().optional(),
  storage: z.string().optional(),
  batteryLife: z.string().optional(),
  weight: z.string().optional(),
  dimensions: z.string().optional(),
  colors: z.array(z.string()).optional(),
  distinguishingFeatures: z.array(z.string()).optional(),
  releaseDate: z.string().datetime().optional().nullable(),
  releaseRegion: z.array(z.string()).optional(),
  discontinuedDate: z.string().datetime().optional().nullable(),
  playsGamesOf: z.array(z.string()).optional(),
  requiresAccessory: z.array(z.string()).optional(),
  imageUrl: z.string().url().optional().nullable(),
  imageCredit: z.string().optional(),
  notes: z.string().optional(),
  slug: z.string().min(1).optional(),
})

// GET /api/retro/console-models/[id] - Get single console model
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const model = await prisma.consoleModel.findUnique({
      where: { id },
      include: {
        variants: {
          orderBy: { variantName: 'asc' },
          include: {
            _count: { select: { priceEntries: true, priceAggregates: true } },
          },
        },
        _count: { select: { variants: true, priceEntries: true, priceAggregates: true } },
      },
    })

    if (!model) {
      return NextResponse.json({ error: 'Modelo no encontrado' }, { status: 404 })
    }

    return NextResponse.json(model)
  } catch (error) {
    console.error('Error fetching console model:', error)
    return NextResponse.json({ error: 'Error al obtener modelo' }, { status: 500 })
  }
}

// PUT /api/retro/console-models/[id] - Update console model
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json()
    const validated = consoleModelUpdateSchema.parse(body)

    // Check slug uniqueness if changing
    if (validated.slug) {
      const existing = await prisma.consoleModel.findFirst({
        where: { slug: validated.slug, NOT: { id } },
      })
      if (existing) {
        return NextResponse.json({ error: 'Slug ya existe' }, { status: 400 })
      }
    }

    const model = await prisma.consoleModel.update({
      where: { id },
      data: {
        ...validated,
        releaseDate: validated.releaseDate ? new Date(validated.releaseDate) : undefined,
        discontinuedDate: validated.discontinuedDate ? new Date(validated.discontinuedDate) : undefined,
        releaseRegion: validated.releaseRegion,
        playsGamesOf: validated.playsGamesOf,
        requiresAccessory: validated.requiresAccessory,
        colors: validated.colors,
        distinguishingFeatures: validated.distinguishingFeatures,
      },
    })

    return NextResponse.json(model)
  } catch (error) {
    console.error('Error updating console model:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Datos inválidos', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al actualizar modelo' }, { status: 500 })
  }
}

// DELETE /api/retro/console-models/[id] - Delete console model
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    // Check if has variants or price entries
    const counts = await prisma.consoleModel.findUnique({
      where: { id },
      select: { _count: { select: { variants: true, priceEntries: true } } },
    })

    if (!counts) {
      return NextResponse.json({ error: 'Modelo no encontrado' }, { status: 404 })
    }

    if (counts._count.variants > 0 || counts._count.priceEntries > 0) {
      return NextResponse.json(
        { error: 'No se puede eliminar: tiene variantes o precios asociados' },
        { status: 400 }
      )
    }

    await prisma.consoleModel.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting console model:', error)
    return NextResponse.json({ error: 'Error al eliminar modelo' }, { status: 500 })
  }
}