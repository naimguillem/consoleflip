import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { marketPriceSchema } from '@/lib/validations'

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

// GET /api/market-prices/[id] - Get single market price
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await getDemoUserId()
    const { id } = await params
    const price = await prisma.marketPrice.findUnique({
      where: { id, userId },
    })

    if (!price) {
      return NextResponse.json({ error: 'Precio no encontrado' }, { status: 404 })
    }

    return NextResponse.json(price)
  } catch (error) {
    console.error('Error fetching market price:', error)
    return NextResponse.json({ error: 'Error al obtener precio' }, { status: 500 })
  }
}

// PUT /api/market-prices/[id] - Update market price
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await getDemoUserId()
    const { id } = await params
    const body = await request.json()

    const validated = marketPriceSchema.parse(body)

    const price = await prisma.marketPrice.update({
      where: { id, userId },
      data: validated,
    })

    return NextResponse.json(price)
  } catch (error) {
    console.error('Error updating market price:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Datos inválidos', details: error }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al actualizar precio' }, { status: 500 })
  }
}

// DELETE /api/market-prices/[id] - Delete market price
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await getDemoUserId()
    const { id } = await params
    await prisma.marketPrice.delete({
      where: { id, userId },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting market price:', error)
    return NextResponse.json({ error: 'Error al eliminar precio' }, { status: 500 })
  }
}