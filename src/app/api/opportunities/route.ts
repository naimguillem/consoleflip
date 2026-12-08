import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { opportunitySchema } from '@/lib/validations'
import { evaluateOpportunity, calculatePlatformFee } from '@/lib/calculations'
import { OpportunityStatus, Platform, OpportunityRating } from '@prisma/client'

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

// GET /api/opportunities - List all opportunities
export async function GET(request: NextRequest) {
  try {
    const userId = await getDemoUserId()
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') as OpportunityStatus | null
    const platform = searchParams.get('platform') as Platform | null
    const rating = searchParams.get('rating') as OpportunityRating | null

    const where: { userId: string; status?: OpportunityStatus; platform?: Platform; rating?: OpportunityRating } = { userId }
    if (status) where.status = status
    if (platform) where.platform = platform
    if (rating) where.rating = rating

    const opportunities = await prisma.opportunity.findMany({
      where,
      orderBy: [
        { rating: 'asc' }, // GOOD first
        { potentialProfit: 'desc' },
        { detectionDate: 'desc' },
      ],
    })

    return NextResponse.json(opportunities)
  } catch (error) {
    console.error('Error fetching opportunities:', error)
    return NextResponse.json({ error: 'Error al obtener oportunidades' }, { status: 500 })
  }
}

// POST /api/opportunities - Create new opportunity
export async function POST(request: NextRequest) {
  try {
    const userId = await getDemoUserId()
    const body = await request.json()

    const validated = opportunitySchema.parse(body)

    // Calculate derived fields
    const estimatedFees = calculatePlatformFee(validated.platform, validated.listedPrice)
    const evaluation = evaluateOpportunity(
      validated.listedPrice,
      validated.estimatedMarketPrice || null,
      validated.condition,
      validated.platform,
      estimatedFees,
      0, // repair cost not in opportunity yet
      30 // target profit
    )

    const opportunity = await prisma.opportunity.create({
      data: {
        ...validated,
        userId,
        potentialProfit: evaluation.potentialProfit,
        potentialMargin: evaluation.potentialMargin,
        rating: evaluation.rating,
      },
    })

    return NextResponse.json(opportunity, { status: 201 })
  } catch (error) {
    console.error('Error creating opportunity:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Datos inválidos', details: error }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al crear oportunidad' }, { status: 500 })
  }
}