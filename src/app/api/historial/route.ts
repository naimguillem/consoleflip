import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { productSchema } from '@/lib/validations'
import { calculateTotalCost, calculateNetProfit, calculateMargin, calculateROI } from '@/lib/calculations'
import * as Papa from 'papaparse'
import { ProductStatus, Platform, Condition } from '@prisma/client'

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

// GET /api/historial - List all historical operations (products with isHistorical or all products)
export async function GET(request: NextRequest) {
  try {
    const userId = await getDemoUserId()
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') as ProductStatus | null
    const model = searchParams.get('model')
    const platform = searchParams.get('platform') as Platform | null
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')
    const isHistorical = searchParams.get('isHistorical')

    const where: { 
      userId: string
      status?: ProductStatus
      model?: { contains: string; mode: 'insensitive' }
      purchasePlatform?: Platform
      isHistorical?: boolean
      purchaseDate?: { gte?: Date; lte?: Date }
    } = { userId }
    if (status) where.status = status
    if (model) where.model = { contains: model, mode: 'insensitive' }
    if (platform) where.purchasePlatform = platform
    if (isHistorical !== null) where.isHistorical = isHistorical === 'true'
    if (startDate || endDate) {
      where.purchaseDate = {}
      if (startDate) where.purchaseDate.gte = new Date(startDate)
      if (endDate) where.purchaseDate.lte = new Date(endDate)
    }

    const products = await prisma.product.findMany({
      where,
      orderBy: { purchaseDate: 'desc' },
      include: {
        lot: true,
      },
    })

    return NextResponse.json(products)
  } catch (error) {
    console.error('Error fetching historial:', error)
    return NextResponse.json({ error: 'Error al obtener historial' }, { status: 500 })
  }
}

// POST /api/historial - Create new historical operation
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
    let daysToSell: number | null = null

    if (validated.salePrice && validated.saleDate) {
      profit = calculateNetProfit(totalCost, {
        salePrice: validated.salePrice,
        saleFees: validated.saleFees || 0,
      })
      const purchaseDate = validated.purchaseDate ? new Date(validated.purchaseDate) : new Date()
      daysToSell = Math.ceil(
        (new Date(validated.saleDate).getTime() - purchaseDate.getTime()) /
        (1000 * 60 * 60 * 24)
      )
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
        isHistorical: true,
        lotId: validated.lotId ?? null,
        status,
      },
    })

    return NextResponse.json(product, { status: 201 })
  } catch (error) {
    console.error('Error creating historial:', error)
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Datos inválidos', details: error }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al crear operación histórica' }, { status: 500 })
  }
}

// POST /api/historial/import - Import from CSV
export async function PUT(request: NextRequest) {
  try {
    const userId = await getDemoUserId()
    const formData = await request.formData()
    const file = formData.get('file') as File

    if (!file) {
      return NextResponse.json({ error: 'No se ha proporcionado archivo' }, { status: 400 })
    }

    const text = await file.text()
    const results = Papa.parse(text, {
      header: true,
      skipEmptyLines: true,
    })

    if (results.errors.length > 0) {
      console.warn('CSV parse warnings:', results.errors)
    }

    const newProducts = []
    for (const row of results.data as Record<string, string>[]) {
      const purchasePrice = parseFloat(row['Precio compra'] || row['purchasePrice'] || '0') || 0
      const shippingCost = parseFloat(row['Envío'] || row['shippingCost'] || '0') || 0
      const repairCost = parseFloat(row['Reparación'] || row['repairCost'] || '0') || 0
      const accessoriesCost = parseFloat(row['Accesorios'] || row['accessoriesCost'] || '0') || 0
      const otherCosts = parseFloat(row['Otros gastos'] || row['otherCosts'] || '0') || 0
      const totalCost = purchasePrice + shippingCost + repairCost + accessoriesCost + otherCosts
      const salePrice = parseFloat(row['Precio venta'] || row['salePrice'] || '0') || 0
      const saleFees = parseFloat(row['Comisiones'] || row['saleFees'] || '0') || 0

      let profit: number | null = null
      let daysToSell: number | null = null

      if (salePrice && (row['Fecha venta'] || row['saleDate'])) {
        profit = salePrice - totalCost - saleFees
        daysToSell = Math.ceil(
          (new Date(row['Fecha venta'] || row['saleDate']).getTime() - new Date(row['Fecha compra'] || row['purchaseDate']).getTime()) /
          (1000 * 60 * 60 * 24)
        )
      }

      // Map status string to ProductStatus
      const statusStr = row['Estado operación'] || row['status'] || 'SOLD'
      const statusMap: Record<string, ProductStatus> = {
        'SOLD': 'SOLD',
        'LISTED': 'LISTED',
        'IN_INVENTORY': 'IN_INVENTORY',
        'RETURNED': 'RETURNED',
        'LOST': 'LOST',
        'CANCELLED': 'LOST',
        'Vendido': 'SOLD',
        'En venta': 'LISTED',
        'En inventario': 'IN_INVENTORY',
        'Devuelto': 'RETURNED',
        'Perdido': 'LOST',
        'Cancelado': 'LOST',
      }
      const status = statusMap[statusStr] || 'SOLD'

      const product = await prisma.product.create({
        data: {
          name: row['Producto'] || row['name'] || '',
          model: row['Modelo'] || row['model'] || '',
          variant: row['Variante'] || row['variant'] || null,
          capacity: row['Capacidad'] || row['capacity'] || null,
          edition: row['Edición'] || row['edition'] || null,
          condition: (row['Estado'] || row['condition'] || 'GOOD') as Condition,
          purchasePrice,
          shippingCost,
          repairCost,
          accessoriesCost,
          otherCosts,
          totalCost,
          purchaseDate: row['Fecha compra'] || row['purchaseDate'] ? new Date(row['Fecha compra'] || row['purchaseDate']) : new Date(),
          purchasePlatform: (row['Plataforma compra'] || row['purchasePlatform'] || 'VINTED') as Platform,
          status,
          salePrice: salePrice || null,
          salePlatform: (row['Plataforma venta'] || row['salePlatform']) as Platform | null || null,
          saleDate: row['Fecha venta'] || row['saleDate'] ? new Date(row['Fecha venta'] || row['saleDate']) : null,
          saleFees,
          profit,
          daysToSell,
          notes: row['Notas'] || row['notes'] || '',
          photos: [],
          userId,
          isHistorical: true,
        },
      })
      newProducts.push(product)
    }

    return NextResponse.json({ imported: newProducts.length, products: newProducts }, { status: 201 })
  } catch (error) {
    console.error('Error importing historial:', error)
    return NextResponse.json({ error: 'Error al importar historial' }, { status: 500 })
  }
}