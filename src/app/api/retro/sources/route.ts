import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { SourceType, SyncStatus } from '@prisma/client'

const sourceSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
  type: z.nativeEnum(SourceType),
  baseUrl: z.string().url().optional(),
  requiresAuth: z.boolean().default(false),
  license: z.string().optional(),
})

// GET /api/retro/sources - List all price sources
export async function GET(request: NextRequest) {
  try {
    const sources = await prisma.priceSource.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { entries: true, syncLogs: true } },
        syncLogs: { take: 1, orderBy: { startedAt: 'desc' } },
      },
    })

    return NextResponse.json(sources)
  } catch (error) {
    console.error('Error fetching price sources:', error)
    return NextResponse.json({ error: 'Error al obtener fuentes' }, { status: 500 })
  }
}

// POST /api/retro/sources - Create new price source
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validated = sourceSchema.parse(body)

    const source = await prisma.priceSource.create({ data: validated })
    return NextResponse.json(source, { status: 201 })
  } catch (error) {
    console.error('Error creating price source:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Datos inválidos', details: error.issues }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al crear fuente' }, { status: 500 })
  }
}