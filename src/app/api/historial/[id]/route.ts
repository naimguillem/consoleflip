import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { productSchema } from '@/lib/validations'
import { calculateTotalCost, calculateNetProfit, calculateMargin, calculateROI } from '@/lib/calculations'

// GET /api/historial/[id] - Get single historical operation
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const product = await prisma.product.findUnique({
      where: { id },
      include: { lot: true },
    })

    if (!product) {
      return NextResponse.json({ error: 'Operación no encontrada' }, { status: 404 })
    }

    return NextResponse.json(product)
  } catch (error) {
    console.error('Error fetching historial:', error)
    return NextResponse.json({ error: 'Error al obtener operación' }, { status: 500 })
  }
}

// PUT /api/historial/[id] - Update historical operation
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json()

    const validated = productSchema.parse(body)

    // Fetch existing product to get purchaseDate for daysToSell calculation
    const existingProduct = await prisma.product.findUnique({ where: { id } })
    const purchaseDate = existingProduct?.purchaseDate ?? new Date()

    // Calculate derived fields
    const totalCost = calculateTotalCost({
      purchasePrice: validated.purchasePrice,
      shippingCost: validated.shippingCost,
      repairCost: validated.repairCost,
      accessoriesCost: validated.accessoriesCost,
      otherCosts: validated.otherCosts,
    })

    let profit: number | null = null
    let daysToSell: number | null = null

    if (validated.salePrice && validated.saleDate) {
      profit = calculateNetProfit(totalCost, {
        salePrice: validated.salePrice,
        saleFees: validated.saleFees || 0,
      })
      daysToSell = Math.ceil(
        (new Date(validated.saleDate).getTime() - new Date(purchaseDate).getTime()) /
        (1000 * 60 * 60 * 24)
      )
    }

    // Map CANCELLED to LOST for Prisma enum
    const status = validated.status === 'CANCELLED' ? 'LOST' : validated.status

    const product = await prisma.product.update({
      where: { id },
      data: {
        ...validated,
        totalCost,
        profit,
        daysToSell,
        photos: validated.photos || [],
        isHistorical: true,
        lotId: validated.lotId ?? null,
        status,
      },
    })

    return NextResponse.json(product)
  } catch (error) {
    console.error('Error updating historial:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Datos inválidos', details: error }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al actualizar operación' }, { status: 500 })
  }
}

// DELETE /api/historial/[id] - Delete historical operation
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    await prisma.product.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting historial:', error)
    return NextResponse.json({ error: 'Error al eliminar operación' }, { status: 500 })
  }
}