import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { lotSchema } from '@/lib/validations'

async function getDemoUserId() {
  const demoUser = await prisma.user.findUnique({
    where: { email: 'demo@consoleflip.com' },
    select: { id: true }
  })
  if (!demoUser) {
    throw new Error('Usuario demo no encontrado')
  }
  return demoUser.id
}

// GET /api/lots - List all lots
export async function GET(request: NextRequest) {
  try {
    const userId = await getDemoUserId()

    const lots = await prisma.lot.findMany({
      where: { userId },
      orderBy: { purchaseDate: 'desc' },
      include: {
        products: true,
      },
    })

    return NextResponse.json(lots)
  } catch (error) {
    console.error('Error fetching lots:', error)
    return NextResponse.json({ error: 'Error al obtener lotes' }, { status: 500 })
  }
}

// POST /api/lots - Create new lot
export async function POST(request: NextRequest) {
  try {
    const userId = await getDemoUserId()
    const body = await request.json()

    const validated = lotSchema.parse(body)

    const lot = await prisma.lot.create({
      data: {
        ...validated,
        userId,
      },
    })

    return NextResponse.json(lot, { status: 201 })
  } catch (error) {
    console.error('Error creating lot:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Datos inválidos', details: error }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al crear lote' }, { status: 500 })
  }
}