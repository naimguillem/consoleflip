import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { opportunitySchema } from '@/lib/validations'
import { evaluateOpportunity, calculatePlatformFee } from '@/lib/calculations'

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

// GET /api/opportunities/[id] - Get single opportunity
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await getDemoUserId()
    const { id } = await params
    const opportunity = await prisma.opportunity.findUnique({
      where: { id, userId },
    })

    if (!opportunity) {
      return NextResponse.json({ error: 'Oportunidad no encontrada' }, { status: 404 })
    }

    return NextResponse.json(opportunity)
  } catch (error) {
    console.error('Error fetching opportunity:', error)
    return NextResponse.json({ error: 'Error al obtener oportunidad' }, { status: 500 })
  }
}

// PUT /api/opportunities/[id] - Update opportunity
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await getDemoUserId()
    const { id } = await params
    const body = await request.json()

    const validated = opportunitySchema.parse(body)

    // Recalculate derived fields
    const estimatedFees = calculatePlatformFee(validated.platform, validated.listedPrice)
    const evaluation = evaluateOpportunity(
      validated.listedPrice,
      validated.estimatedMarketPrice || null,
      validated.condition,
      validated.platform,
      estimatedFees,
      0,
      30
    )

    const opportunity = await prisma.opportunity.update({
      where: { id, userId },
      data: {
        ...validated,
        potentialProfit: evaluation.potentialProfit,
        potentialMargin: evaluation.potentialMargin,
        rating: evaluation.rating,
      },
    })

    return NextResponse.json(opportunity)
  } catch (error) {
    console.error('Error updating opportunity:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Datos inválidos', details: error }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al actualizar oportunidad' }, { status: 500 })
  }
}

// DELETE /api/opportunities/[id] - Delete opportunity
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await getDemoUserId()
    const { id } = await params
    await prisma.opportunity.delete({
      where: { id, userId },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting opportunity:', error)
    return NextResponse.json({ error: 'Error al eliminar oportunidad' }, { status: 500 })
  }
}