import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { productSchema } from '@/lib/validations'
import { calculateTotalCost, calculateNetProfit, calculateMargin, calculateROI } from '@/lib/calculations'
import { ProductStatus } from '@prisma/client'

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

// GET /api/products - List all products
export async function GET(request: NextRequest) {
  try {
    const userId = await getDemoUserId()
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') as ProductStatus | null
    const model = searchParams.get('model')

    const where: { userId: string; status?: ProductStatus; model?: { contains: string; mode: 'insensitive' } } = { userId }
    if (status) where.status = status
    if (model) where.model = { contains: model, mode: 'insensitive' }

    const products = await prisma.product.findMany({
      where,
      orderBy: { purchaseDate: 'desc' },
      include: {
        lot: true,
      },
    })

    return NextResponse.json(products)
  } catch (error) {
    console.error('Error fetching products:', error)
    return NextResponse.json({ error: 'Error al obtener productos' }, { status: 500 })
  }
}

// POST /api/products - Create new product
export async function POST(request: NextRequest) {
  try {
    const userId = await getDemoUserId()
    const body = await request.json()

    const validated = productSchema.parse(body)

    // Calculate derived fields
    const totalCost = calculateTotalCost({
      purchasePrice: validated.purchasePrice,
      shippingCost: validated.shippingCost,
      repairCost: validated.repairCost,
      accessoriesCost: validated.accessoriesCost,
      otherCosts: validated.otherCosts,
    })

    let profit: number | null = null
    const daysToSell = null

    // For new products, purchaseDate is set by DB default, so daysToSell is calculated on update
    if (validated.salePrice && validated.saleDate) {
      profit = calculateNetProfit(totalCost, {
        salePrice: validated.salePrice,
        saleFees: validated.saleFees || 0,
      })
      // daysToSell will be calculated when the product is updated with a saleDate
    }

    // Map CANCELLED to LOST for Prisma enum
    const status = validated.status === 'CANCELLED' ? 'LOST' : validated.status

    const product = await prisma.product.create({
      data: {
        ...validated,
        userId,
        totalCost,
        profit,
        daysToSell,
        photos: validated.photos || [],
        lotId: validated.lotId ?? null,
        status,
      },
    })

    return NextResponse.json(product, { status: 201 })
  } catch (error) {
    console.error('Error creating product:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Datos inválidos', details: error }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al crear producto' }, { status: 500 })
  }
}