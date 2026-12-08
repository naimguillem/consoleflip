import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

// Validation schemas
const platformFamilyEnum = [
  'NDS', 'NDS_LITE', 'NDSI', 'NDSI_XL', 'N3DS', 'N3DS_XL', 'N2DS',
  'NEW_N3DS', 'NEW_N3DS_XL', 'NEW_N2DS_XL', 'GB_DMG', 'GB_POCKET',
  'GB_COLOR', 'GBA', 'GBA_SP_AGS001', 'GBA_SP_AGS101', 'GB_MICRO',
  'PSP_1000', 'PSP_2000', 'PSP_3000', 'PSP_GO', 'VITA_1000', 'VITA_2000',
  'NES', 'SNES', 'N64', 'GAMECUBE'
] as const

const consoleModelCreateSchema = z.object({
  family: z.enum(platformFamilyEnum),
  commercialName: z.string().min(1),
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
  releaseDate: z.string().datetime().optional(),
  releaseRegion: z.array(z.string()).optional(),
  discontinuedDate: z.string().datetime().optional(),
  playsGamesOf: z.array(z.string()).optional(),
  requiresAccessory: z.array(z.string()).optional(),
  imageUrl: z.string().url().optional(),
  imageCredit: z.string().optional(),
  notes: z.string().optional(),
  slug: z.string().min(1),
})

const consoleModelUpdateSchema = consoleModelCreateSchema.partial()

// GET /api/retro/console-models - List all console models
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const family = searchParams.get('family')
    const manufacturer = searchParams.get('manufacturer')
    const search = searchParams.get('search')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')

    const where: any = {}
    if (family) where.family = family as typeof platformFamilyEnum[number]
    if (manufacturer) where.manufacturer = manufacturer
    if (search) {
      where.OR = [
        { commercialName: { contains: search, mode: 'insensitive' } },
        { modelCode: { contains: search, mode: 'insensitive' } },
        { slug: { contains: search, mode: 'insensitive' } },
      ]
    }

    const [models, total] = await Promise.all([
      prisma.consoleModel.findMany({
        where,
        orderBy: { commercialName: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          variants: {
            select: { id: true, variantName: true, color: true, condition: true, region: true },
          },
          _count: { select: { variants: true } },
        },
      }),
      prisma.consoleModel.count({ where }),
    ])

    return NextResponse.json({ models, total, page, limit, totalPages: Math.ceil(total / limit) })
  } catch (error) {
    console.error('Error fetching console models:', error)
    return NextResponse.json({ error: 'Error al obtener modelos de consola' }, { status: 500 })
  }
}

// POST /api/retro/console-models - Create new console model
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validated = consoleModelCreateSchema.parse(body)

    // Check slug uniqueness
    const existing = await prisma.consoleModel.findUnique({ where: { slug: validated.slug } })
    if (existing) {
      return NextResponse.json({ error: 'Slug ya existe' }, { status: 400 })
    }

    const model = await prisma.consoleModel.create({
      data: {
        ...validated,
        releaseDate: validated.releaseDate ? new Date(validated.releaseDate) : null,
        discontinuedDate: validated.discontinuedDate ? new Date(validated.discontinuedDate) : null,
        releaseRegion: validated.releaseRegion || [],
        playsGamesOf: validated.playsGamesOf || [],
        requiresAccessory: validated.requiresAccessory || [],
        colors: validated.colors || [],
        distinguishingFeatures: validated.distinguishingFeatures || [],
      },
    })

    return NextResponse.json(model, { status: 201 })
  } catch (error) {
    console.error('Error creating console model:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Datos inválidos', details: error.issues }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al crear modelo' }, { status: 500 })
  }
}