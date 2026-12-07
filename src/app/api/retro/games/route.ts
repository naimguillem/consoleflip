import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { PlatformFamily, Region, MediaType, RetroCondition, Completeness } from '@prisma/client'

const gameCreateSchema = z.object({
  title: z.string().min(1),
  platformFamily: z.nativeEnum(PlatformFamily),
  productCode: z.string().optional(),
  barcode: z.string().optional(),
  developer: z.string().optional(),
  publisher: z.string().optional(),
  genre: z.string().optional(),
  players: z.number().int().positive().optional(),
  releaseDate: z.string().datetime().optional(),
  edition: z.string().optional(),
  variant: z.string().optional(),
  region: z.nativeEnum(Region).default('PAL_ES'),
  subRegion: z.string().optional(),
  languages: z.array(z.string()).optional(),
  mediaType: z.nativeEnum(MediaType).default('CARTRIDGE'),
  description: z.string().optional(),
  imageUrl: z.string().url().optional(),
  imageBackUrl: z.string().url().optional(),
  imageCartUrl: z.string().url().optional(),
  imageCredit: z.string().optional(),
})

const gameUpdateSchema = gameCreateSchema.partial()

// GET /api/retro/games - List games
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const platformFamily = searchParams.get('platformFamily')
    const search = searchParams.get('search')
    const region = searchParams.get('region')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')

    const where: any = {}
    if (platformFamily) where.platformFamily = platformFamily
    if (region) where.region = region
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { normalizedTitle: { contains: search.toLowerCase(), mode: 'insensitive' } },
        { productCode: { contains: search, mode: 'insensitive' } },
        { barcode: { contains: search, mode: 'insensitive' } },
      ]
    }

    const [games, total] = await Promise.all([
      prisma.game.findMany({
        where,
        orderBy: { title: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          variants: {
            select: { id: true, condition: true, region: true, _count: { select: { priceEntries: true } } },
          },
          _count: { select: { variants: true, priceEntries: true } },
        },
      }),
      prisma.game.count({ where }),
    ])

    return NextResponse.json({ games, total, page, limit, totalPages: Math.ceil(total / limit) })
  } catch (error) {
    console.error('Error fetching games:', error)
    return NextResponse.json({ error: 'Error al obtener juegos' }, { status: 500 })
  }
}

// POST /api/retro/games - Create new game
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validated = gameCreateSchema.parse(body)

    // Generate normalized title for search
    const normalizedTitle = validated.title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // Remove accents
      .replace(/[^a-z0-9\s]/g, '')
      .trim()

    // Generate slug
    const slug = `${validated.platformFamily.toLowerCase()}-${normalizedTitle.replace(/\s+/g, '-')}`

    const game = await prisma.game.create({
      data: {
        ...validated,
        normalizedTitle,
        slug,
        releaseDate: validated.releaseDate ? new Date(validated.releaseDate) : null,
        languages: validated.languages || [],
      },
    })

    return NextResponse.json(game, { status: 201 })
  } catch (error) {
    console.error('Error creating game:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Datos inválidos', details: error.issues }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al crear juego' }, { status: 500 })
  }
}