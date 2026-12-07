import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { lotSchema } from '@/lib/validations'

// GET /api/lots/[id] - Get single lot
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const lot = await prisma.lot.findUnique({
      where: { id },
      include: { products: true },
    })

    if (!lot) {
      return NextResponse.json({ error: 'Lote no encontrado' }, { status: 404 })
    }

    return NextResponse.json(lot)
  } catch (error) {
    console.error('Error fetching lot:', error)
    return NextResponse.json({ error: 'Error al obtener lote' }, { status: 500 })
  }
}

// PUT /api/lots/[id] - Update lot
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json()

    const validated = lotSchema.parse(body)

    const lot = await prisma.lot.update({
      where: { id },
      data: validated,
    })

    return NextResponse.json(lot)
  } catch (error) {
    console.error('Error updating lot:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Datos inválidos', details: error }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al actualizar lote' }, { status: 500 })
  }
}

// DELETE /api/lots/[id] - Delete lot
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    await prisma.lot.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting lot:', error)
    return NextResponse.json({ error: 'Error al eliminar lote' }, { status: 500 })
  }
}