import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { lotSchema, lotItemSchema } from '@/lib/validations'
import { allocateLotCosts } from '@/lib/calculations'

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

// GET /api/lots - List all lots with items
export async function GET(request: NextRequest) {
  try {
    const userId = await getDemoUserId()

    const lots = await prisma.lot.findMany({
      where: { userId },
      orderBy: { purchaseDate: 'desc' },
      include: {
        lotItems: true,
        products: true,
      },
    })

    return NextResponse.json(lots)
  } catch (error) {
    console.error('Error fetching lots:', error)
    return NextResponse.json({ error: 'Error al obtener lotes' }, { status: 500 })
  }
}

// POST /api/lots - Create new lot with items
export async function POST(request: NextRequest) {
  try {
    const userId = await getDemoUserId()
    const body = await request.json()

    const { items, ...lotData } = body
    const validatedLot = lotSchema.parse(lotData)
    const validatedItems = items ? z.array(lotItemSchema).parse(items) : []

    // Create lot
    const lot = await prisma.lot.create({
      data: {
        ...validatedLot,
        userId,
      },
    })

    // Create lot items
    const lotItems = []
    for (const item of validatedItems) {
      const lotItem = await prisma.lotItem.create({
        data: {
          lotId: lot.id,
          ...item,
        },
      })
      lotItems.push(lotItem)
    }

    // Auto-allocate costs if method specified and items have estimated values
    if (validatedItems.length > 0 && validatedLot.costAllocationMethod) {
      const allocation = allocateLotCosts(
        validatedLot.purchasePrice,
        validatedItems.map(item => ({
          ...item,
          estimatedValue: item.estimatedValue,
          manualAllocation: item.manualAllocation,
        })),
        validatedLot.costAllocationMethod as any
      )

      // Update lot items with allocated costs
      for (let i = 0; i < allocation.items.length; i++) {
        await prisma.lotItem.update({
          where: { id: lotItems[i].id },
          data: { allocatedCost: allocation.items[i].allocatedCost },
        })
      }

      // Update lot
      await prisma.lot.update({
        where: { id: lot.id },
        data: { totalCostAllocated: allocation.remainingUnallocated === 0 },
      })
    }

    return NextResponse.json({ lot, lotItems }, { status: 201 })
  } catch (error) {
    console.error('Error creating lot:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Datos inválidos', details: error }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al crear lote' }, { status: 500 })
  }
}

// Need to import z
import { z } from 'zod'