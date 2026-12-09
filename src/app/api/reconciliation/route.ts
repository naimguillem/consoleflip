import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

async function getDemoUserId() {
  const demoUser = await prisma.user.findUnique({
    where: { email: 'demo@consoleflip.com' },
    select: { id: true }
  })
  if (!demoUser) throw new Error('Usuario demo no encontrado')
  return demoUser.id
}

// GET /api/reconciliation - Get items pending reconciliation
export async function GET(request: NextRequest) {
  try {
    const userId = await getDemoUserId()
    const { searchParams } = new URL(request.url)
    
    const type = searchParams.get('type') // 'lots' | 'stock' | 'all'
    const status = searchParams.get('status') // 'suggested' | 'confirmed' | 'rejected' | 'pending'
    
    const where: any = { userId }
    
    if (type === 'lots') {
      where.lotDetection = { not: null }
      where.status = { in: ['HISTORICAL_PURCHASE', 'HISTORICAL_SALE'] }
    } else if (type === 'stock') {
      where.status = 'PENDING_RECONCILIATION'
    } else if (type === 'all') {
      where.OR = [
        { lotDetection: { not: null } },
        { status: 'PENDING_RECONCILIATION' }
      ]
    }
    
    if (status) {
      if (status === 'suggested') {
        where.lotDetection = { path: ['suggested'], equals: true }
      } else if (status === 'confirmed') {
        where.lotDetection = { path: ['confirmed'], equals: true }
      } else if (status === 'rejected') {
        where.lotDetection = { path: ['rejected'], equals: true }
      } else if (status === 'pending') {
        where.lotDetection = { path: ['suggested'], equals: true }
        where.lotDetection = { path: ['confirmed'], equals: false }
        where.lotDetection = { path: ['rejected'], equals: false }
      }
    }

    const items = await prisma.product.findMany({
      where,
      orderBy: { purchaseDate: 'desc' },
      include: { lot: true },
    })

    return NextResponse.json(items)
  } catch (error) {
    console.error('Error fetching reconciliation items:', error)
    return NextResponse.json({ error: 'Error al obtener items de reconciliación' }, { status: 500 })
  }
}

// PATCH /api/reconciliation - Update reconciliation status
export async function PATCH(request: NextRequest) {
  try {
    const userId = await getDemoUserId()
    const body = await request.json()
    
    const schema = z.object({
      productId: z.string(),
      action: z.enum(['confirm_lot', 'reject_lot', 'move_to_stock', 'create_manual']),
      lotConfirmed: z.boolean().optional(),
      lotRejected: z.boolean().optional(),
      // For move_to_stock
      stockData: z.object({
        name: z.string().optional(),
        model: z.string().optional(),
        variant: z.string().optional(),
        capacity: z.string().optional(),
        edition: z.string().optional(),
        condition: z.enum(['NEW', 'LIKE_NEW', 'GOOD', 'FAIR', 'POOR', 'FOR_PARTS']).optional(),
        purchasePrice: z.number().optional(),
        shippingCost: z.number().optional(),
        repairCost: z.number().optional(),
        accessoriesCost: z.number().optional(),
        otherCosts: z.number().optional(),
        purchasePlatform: z.enum(['VINTED', 'WALLAPOP', 'EBAY', 'FACEBOOK_MARKETPLACE', 'CASH_CONVERTERS', 'GAME', 'CEC', 'OTHER']).optional(),
        purchaseDate: z.string().optional(),
        salePrice: z.number().optional(),
        salePlatform: z.enum(['VINTED', 'WALLAPOP', 'EBAY', 'FACEBOOK_MARKETPLACE', 'CASH_CONVERTERS', 'GAME', 'CEC', 'OTHER']).optional().nullable(),
        saleDate: z.string().optional(),
        saleFees: z.number().optional(),
        costKnown: z.boolean().optional(),
        costEstimated: z.boolean().optional(),
        originalDescription: z.string().optional(),
      }).optional(),
    })
    const validated = schema.parse(body)
 
    const { productId, action, stockData } = validated
    
    const product = await prisma.product.findUnique({
      where: { id: productId, userId }
    })

    if (!product) {
      return NextResponse.json({ error: 'Producto no encontrado' }, { status: 404 })
    }

    let updatedProduct

    if (action === 'confirm_lot') {
      // Confirm lot detection
      updatedProduct = await prisma.product.update({
        where: { id: product.id },
        data: {
          lotDetection: {
            ...(product.lotDetection as any || {}),
            confirmed: true,
            rejected: false,
            suggested: false,
          },
        },
      })
    } else if (action === 'reject_lot') {
      // Reject lot detection
      updatedProduct = await prisma.product.update({
        where: { id: product.id },
        data: {
          lotDetection: {
            ...(product.lotDetection as any || {}),
            rejected: true,
            confirmed: false,
            suggested: false,
          },
        },
      })
    } else if (action === 'move_to_stock') {
      // Move historical item to current stock (reconciliation)
      if (!stockData) {
        return NextResponse.json({ error: 'stockData requerido para move_to_stock' }, { status: 400 })
      }

      const totalCost = (stockData.purchasePrice || 0) +
        (stockData.shippingCost || 0) +
        (stockData.repairCost || 0) +
        (stockData.accessoriesCost || 0) +
        (stockData.otherCosts || 0)

      let profit: number | null = null
      let daysToSell: number | null = null

      if (stockData.salePrice && stockData.saleDate) {
        profit = stockData.salePrice - totalCost - (stockData.saleFees || 0)
        const purchaseDate = new Date(stockData.purchaseDate || new Date())
        daysToSell = Math.ceil(
          (new Date(stockData.saleDate).getTime() - purchaseDate.getTime()) /
          (1000 * 60 * 60 * 24)
        )
      }

      updatedProduct = await prisma.product.update({
        where: { id: product.id },
        data: {
          ...stockData,
          purchasePrice: stockData.purchasePrice || product.purchasePrice,
          shippingCost: stockData.shippingCost || product.shippingCost,
          repairCost: stockData.repairCost || product.repairCost,
          accessoriesCost: stockData.accessoriesCost || product.accessoriesCost,
          otherCosts: stockData.otherCosts || product.otherCosts,
          totalCost,
          purchaseDate: stockData.purchaseDate ? new Date(stockData.purchaseDate) : product.purchaseDate,
          purchasePlatform: stockData.purchasePlatform || product.purchasePlatform,
          status: 'IN_INVENTORY',
          salePrice: stockData.salePrice || product.salePrice,
          salePlatform: stockData.salePlatform ?? product.salePlatform,
          saleDate: stockData.saleDate ? new Date(stockData.saleDate) : product.saleDate,
          saleFees: stockData.saleFees || product.saleFees,
          profit,
          daysToSell,
          costKnown: stockData.costKnown ?? product.costKnown,
          costEstimated: stockData.costEstimated ?? product.costEstimated,
          originalDescription: stockData.originalDescription || product.originalDescription,
          // Keep lotDetection for traceability
          lotDetection: product.lotDetection ?? undefined,
        },
      })
    } else if (action === 'create_manual') {
      // Create a new manual stock item
      if (!stockData) {
        return NextResponse.json({ error: 'stockData requerido para create_manual' }, { status: 400 })
      }

      const totalCost = (stockData.purchasePrice || 0) +
        (stockData.shippingCost || 0) +
        (stockData.repairCost || 0) +
        (stockData.accessoriesCost || 0) +
        (stockData.otherCosts || 0)

      let profit: number | null = null
      let daysToSell: number | null = null

      if (stockData.salePrice && stockData.saleDate) {
        profit = stockData.salePrice - totalCost - (stockData.saleFees || 0)
        const purchaseDate = new Date(stockData.purchaseDate || new Date())
        daysToSell = Math.ceil(
          (new Date(stockData.saleDate).getTime() - purchaseDate.getTime()) /
          (1000 * 60 * 60 * 24)
        )
      }

      const newProduct = await prisma.product.create({
        data: {
          userId,
          name: stockData.name || '',
          model: stockData.model || '',
          variant: stockData.variant || '',
          capacity: stockData.capacity || '',
          edition: stockData.edition || '',
          condition: stockData.condition || 'GOOD',
          purchasePrice: stockData.purchasePrice || 0,
          shippingCost: stockData.shippingCost || 0,
          repairCost: stockData.repairCost || 0,
          accessoriesCost: stockData.accessoriesCost || 0,
          otherCosts: stockData.otherCosts || 0,
          totalCost,
          purchaseDate: stockData.purchaseDate ? new Date(stockData.purchaseDate) : new Date(),
          purchasePlatform: stockData.purchasePlatform || 'OTHER',
          status: 'IN_INVENTORY',
          salePrice: stockData.salePrice || null,
          salePlatform: stockData.salePlatform || null,
          saleDate: stockData.saleDate ? new Date(stockData.saleDate) : null,
          saleFees: stockData.saleFees || 0,
          profit,
          daysToSell,
          costKnown: stockData.costKnown ?? true,
          costEstimated: stockData.costEstimated ?? false,
          originalDescription: stockData.originalDescription || '',
          isHistorical: false,
        },
      })

      return NextResponse.json(newProduct, { status: 201 })
    } else {
      return NextResponse.json({ error: 'Acción no válida' }, { status: 400 })
    }

    return NextResponse.json(updatedProduct)
  } catch (error) {
    console.error('Error updating reconciliation:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Datos inválidos', details: error }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al actualizar reconciliación' }, { status: 500 })
  }
}