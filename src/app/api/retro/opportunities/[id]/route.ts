import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { OpportunityRadar } from '@/lib/retro/opportunity'

const updateOpportunitySchema = z.object({
  status: z.enum(['PENDING', 'CONTACTING', 'BOUGHT', 'DISCARDED', 'EXPIRED']).optional(),
  rating: z.enum(['GOOD', 'QUESTIONABLE', 'NOT_PROFITABLE', 'UNKNOWN']).optional(),
  notes: z.string().optional(),
  potentialProfit: z.number().optional(),
  potentialMargin: z.number().optional(),
  maxRecommendedPrice: z.number().optional(),
})

// GET /api/retro/opportunities/[id]
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const opportunity = await prisma.opportunity.findUnique({
      where: { id },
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

// PUT /api/retro/opportunities/[id]
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json()
    const validated = z.object({
      status: z.enum(['PENDING', 'CONTACTING', 'BOUGHT', 'DISCARDED', 'EXPIRED']).optional(),
      rating: z.enum(['GOOD', 'QUESTIONABLE', 'NOT_PROFITABLE', 'UNKNOWN']).optional(),
      notes: z.string().optional(),
      potentialProfit: z.number().optional(),
      potentialMargin: z.number().optional(),
      maxRecommendedPrice: z.number().optional(),
    }).parse(await request.json())

    const opportunity = await prisma.opportunity.update({
      where: { id },
      data: validated,
    })

    return NextResponse.json(opportunity)
  } catch (error) {
    console.error('Error updating opportunity:', error)
    return NextResponse.json({ error: 'Error al actualizar oportunidad' }, { status: 500 })
  }
}

// DELETE /api/retro/opportunities/[id]
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    await prisma.opportunity.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting opportunity:', error)
    return NextResponse.json({ error: 'Error al eliminar oportunidad' }, { status: 500 })
  }
}

// POST /api/retro/opportunities/[id]/convert - Convert to purchase
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json()

    const validated = z.object({
      purchasePrice: z.number().positive(),
      shippingCost: z.number().min(0).default(0),
      repairCost: z.number().min(0).default(0),
      accessoriesCost: z.number().min(0).default(0),
      otherCosts: z.number().min(0).default(0),
      purchasePlatform: z.string().min(1),
      purchaseDate: z.string().datetime(),
      condition: z.string().min(1),
      region: z.string().min(1),
      notes: z.string().optional(),
    }).parse(body)

    const productId = await OpportunityRadar.convertToPurchase(id, body)

    return NextResponse.json({ success: true, productId }, { status: 201 })
  } catch (error) {
    console.error('Error converting opportunity:', error)
    return NextResponse.json({ error: 'Error convirtiendo oportunidad' }, { status: 500 })
  }
}