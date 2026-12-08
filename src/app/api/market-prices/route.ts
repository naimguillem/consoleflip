import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { marketPriceSchema } from '@/lib/validations'
import { Condition, Platform } from '@prisma/client'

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

// GET /api/market-prices - List all market prices
export async function GET(request: NextRequest) {
  try {
    const userId = await getDemoUserId()
    const { searchParams } = new URL(request.url)
    const model = searchParams.get('model')
    const variant = searchParams.get('variant')
    const condition = searchParams.get('condition') as Condition | null
    const platform = searchParams.get('platform') as Platform | null
    const isSold = searchParams.get('isSold')

    const where: { userId: string; model?: { contains: string; mode: 'insensitive' }; variant?: string; condition?: Condition; platform?: Platform; isSold?: boolean } = { userId }
    if (model) where.model = { contains: model, mode: 'insensitive' }
    if (variant) where.variant = variant
    if (condition) where.condition = condition
    if (platform) where.platform = platform
    if (isSold !== null) where.isSold = isSold === 'true'

    const prices = await prisma.marketPrice.findMany({
      where,
      orderBy: { date: 'desc' },
    })

    return NextResponse.json(prices)
  } catch (error) {
    console.error('Error fetching market prices:', error)
    return NextResponse.json({ error: 'Error al obtener precios de mercado' }, { status: 500 })
  }
}

// POST /api/market-prices - Create new market price
export async function POST(request: NextRequest) {
  try {
    const userId = await getDemoUserId()
    const body = await request.json()

    const validated = marketPriceSchema.parse(body)

    const price = await prisma.marketPrice.create({
      data: {
        ...validated,
        userId,
      },
    })

    return NextResponse.json(price, { status: 201 })
  } catch (error) {
    console.error('Error creating market price:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Datos inválidos', details: error }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al crear precio de mercado' }, { status: 500 })
  }
}