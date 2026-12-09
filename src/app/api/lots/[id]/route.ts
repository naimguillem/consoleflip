import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { lotSchema, lotItemSchema } from '@/lib/validations'
import { allocateLotCosts } from '@/lib/calculations'
import { z } from 'zod'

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

// GET /api/lots/[id] - Get single lot with items
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await getDemoUserId()
    const { id } = await params
    const lot = await prisma.lot.findUnique({
      where: { id, userId },
      include: {
        lotItems: true,
        products: true,
      },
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
    const userId = await getDemoUserId()
    const { id } = await params
    const body = await request.json()

    const { items, ...lotData } = body
    const validatedLot = lotSchema.parse(lotData)
    const validatedItems = items ? z.array(lotItemSchema).parse(items) : []

    // Verify lot exists
    const existingLot = await prisma.lot.findUnique({ where: { id, userId } })
    if (!existingLot) {
      return NextResponse.json({ error: 'Lote no encontrado' }, { status: 404 })
    }

    // Update lot
    const lot = await prisma.lot.update({
      where: { id, userId },
      data: {
        ...validatedLot,
      },
    })

    // Update/replace items if provided
    if (items) {
      // Delete existing items
      await prisma.lotItem.deleteMany({ where: { lotId: id } })

      // Create new items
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

      // Re-allocate costs if method specified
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

        for (let i = 0; i < allocation.items.length; i++) {
          await prisma.lotItem.update({
            where: { id: lotItems[i].id },
            data: { allocatedCost: allocation.items[i].allocatedCost },
          })
        }

        await prisma.lot.update({
          where: { id: lot.id },
          data: { totalCostAllocated: allocation.remainingUnallocated === 0 },
        })
      }
    }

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
    const userId = await getDemoUserId()
    const { id } = await params
    await prisma.lot.delete({
      where: { id, userId },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting lot:', error)
    return NextResponse.json({ error: 'Error al eliminar lote' }, { status: 500 })
  }
}

// POST /api/lots/[id]/allocate - Re-partir costes del lote
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await getDemoUserId()
    const { id } = await params
    const body = await request.json()
    const { method } = body // MANUAL | PROPORTIONAL | EQUAL

    const lot = await prisma.lot.findUnique({
      where: { id, userId },
      include: { lotItems: true },
    })

    if (!lot) {
      return NextResponse.json({ error: 'Lote no encontrado' }, { status: 404 })
    }

    const allocation = allocateLotCosts(
      lot.purchasePrice,
      lot.lotItems.map(item => ({
        name: item.name,
        quantity: item.quantity,
        estimatedValue: item.allocatedCost || undefined,
        manualAllocation: item.allocatedCost || undefined,
      })),
      method || 'PROPORTIONAL'
    )

    // Update items with new allocation
    for (let i = 0; i < allocation.items.length; i++) {
      await prisma.lotItem.update({
        where: { id: lot.lotItems[i].id },
        data: { allocatedCost: allocation.items[i].allocatedCost },
      })
    }

    await prisma.lot.update({
      where: { id },
      data: { totalCostAllocated: allocation.remainingUnallocated === 0 },
    })

    return NextResponse.json({ allocation })
  } catch (error) {
    console.error('Error allocating lot costs:', error)
    return NextResponse.json({ error: 'Error al repartir costes' }, { status: 500 })
  }
}