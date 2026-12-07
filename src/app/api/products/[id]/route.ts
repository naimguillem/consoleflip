import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { productSchema } from '@/lib/validations'
import { calculateTotalCost, calculateNetProfit, calculateMargin, calculateROI } from '@/lib/calculations'

// GET /api/products/[id] - Get single product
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
      return NextResponse.json({ error: 'Producto no encontrado' }, { status: 404 })
    }

    return NextResponse.json(product)
  } catch (error) {
    console.error('Error fetching product:', error)
    return NextResponse.json({ error: 'Error al obtener producto' }, { status: 500 })
  }
}

// PUT /api/products/[id] - Update product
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
    let margin: number | null = null
    let roi: number | null = null
    const daysToSell = validated.salePrice && validated.saleDate
      ? Math.ceil(
          (new Date(validated.saleDate).getTime() - new Date(purchaseDate).getTime()) /
          (1000 * 60 * 60 * 24)
        )
      : null

    if (validated.salePrice && validated.saleDate) {
      profit = calculateNetProfit(totalCost, {
        salePrice: validated.salePrice,
        saleFees: validated.saleFees || 0,
      })
      margin = calculateMargin(profit, totalCost)
      roi = calculateROI(profit, totalCost)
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
        lotId: validated.lotId ?? null,
        status,
      },
    })

    return NextResponse.json(product)
  } catch (error) {
    console.error('Error updating product:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Datos inválidos', details: error }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al actualizar producto' }, { status: 500 })
  }
}

// DELETE /api/products/[id] - Delete product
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
    console.error('Error deleting product:', error)
    return NextResponse.json({ error: 'Error al eliminar producto' }, { status: 500 })
  }
}