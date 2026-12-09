import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { productSchema } from '@/lib/validations'
import { calculateTotalCost, calculateNetProfit, calculateMargin, calculateROI } from '@/lib/calculations'
import { ProductStatus, Platform, Condition } from '@prisma/client'
import * as Papa from 'papaparse'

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

// GET /api/historial - List all historical operations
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
        status: validated.status,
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

// PUT /api/historial - Import from CSV/Excel with preview
export async function PUT(request: NextRequest) {
  try {
    const userId = await getDemoUserId()
    const formData = await request.formData()
    const file = formData.get('file') as File
    const confirm = formData.get('confirm') === 'true'
    const importId = formData.get('importId') as string | null

    if (!file) {
      return NextResponse.json({ error: 'No se ha proporcionado archivo' }, { status: 400 })
    }

    // Crear registro de importación
    const csvImport = await prisma.csvImport.create({
      data: {
        userId,
        templateId: 'historial-default', // Se creará template por defecto si no existe
        fileName: file.name,
        fileSize: file.size,
        status: 'PROCESSING',
      },
    })

    const text = await file.text()
    const results = Papa.parse(text, {
      header: true,
      skipEmptyLines: true,
    })

    if (results.errors.length > 0) {
      console.warn('CSV parse warnings:', results.errors)
    }

    const rows = results.data as Record<string, string>[]
    const totalRows = rows.length

    // Preview mode - no confirm
    if (!confirm) {
      const previewData = rows.slice(0, 10).map((row, index) => ({
        rowNumber: index + 1,
        rawData: row,
        parsed: parseHistorialRow(row),
      }))

      await prisma.csvImport.update({
        where: { id: csvImport.id },
        data: {
          status: 'PREVIEW_READY',
          totalRows,
          previewData: previewData as any,
        },
      })

      return NextResponse.json({
        importId: csvImport.id,
        totalRows,
        preview: previewData,
        message: 'Vista previa generada. Confirma para importar.',
      })
    }

    // Confirm mode - process all rows
    if (!importId) {
      return NextResponse.json({ error: 'Falta importId para confirmar' }, { status: 400 })
    }

    const existingImport = await prisma.csvImport.findUnique({
      where: { id: importId, userId },
    })

    if (!existingImport) {
      return NextResponse.json({ error: 'Importación no encontrada' }, { status: 404 })
    }

    const newProducts = []
    const errors: any[] = []
    let createdRows = 0
    let errorRows = 0

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const rowNumber = i + 1

      try {
        const parsed = parseHistorialRow(row)
        
        // Validar datos mínimos
        if (!parsed.name || !parsed.model || !parsed.purchasePrice) {
          throw new Error('Faltan campos obligatorios (nombre, modelo, precio compra)')
        }

        // Check duplicate (idempotency)
        const existing = await prisma.product.findFirst({
          where: {
            userId,
            name: parsed.name,
            model: parsed.model,
            purchasePrice: parsed.purchasePrice,
            purchaseDate: parsed.purchaseDate,
            purchasePlatform: parsed.purchasePlatform,
          },
        })

        if (existing) {
          errors.push({ row: rowNumber, error: 'Duplicado detectado', rawData: row })
          errorRows++
          continue
        }

        const totalCost = calculateTotalCost({
          purchasePrice: parsed.purchasePrice,
          shippingCost: parsed.shippingCost,
          repairCost: parsed.repairCost,
          accessoriesCost: parsed.accessoriesCost,
          otherCosts: parsed.otherCosts,
        })

        let profit: number | null = null
        let daysToSell: number | null = null

        if (parsed.salePrice && parsed.saleDate) {
          profit = calculateNetProfit(totalCost, {
            salePrice: parsed.salePrice,
            saleFees: parsed.saleFees || 0,
          })
          daysToSell = Math.ceil(
            (new Date(parsed.saleDate).getTime() - new Date(parsed.purchaseDate).getTime()) /
            (1000 * 60 * 60 * 24)
          )
        }

        const product = await prisma.product.create({
          data: {
            ...parsed,
            userId,
            totalCost,
            profit,
            daysToSell,
            photos: [],
            isHistorical: true,
            lotId: null,
            status: parsed.status,
          },
        })
        newProducts.push(product)
        createdRows++

        // Registrar fila exitosa
        await prisma.csvImportRow.create({
          data: {
            importId,
            rowNumber,
            rawData: row as any,
            parsedData: parsed as any,
            status: 'IMPORTED',
          },
        })
      } catch (err) {
        errorRows++
        errors.push({ row: rowNumber, error: err instanceof Error ? err.message : 'Error desconocido', rawData: row })
        
        await prisma.csvImportRow.create({
          data: {
            importId,
            rowNumber,
            rawData: row as any,
            status: 'ERROR',
            errorMessage: err instanceof Error ? err.message : 'Error desconocido',
          },
        })
      }
    }

    await prisma.csvImport.update({
      where: { id: importId },
      data: {
        status: errorRows > 0 ? 'COMPLETED_WITH_ERRORS' : 'COMPLETED',
        processedRows: totalRows,
        createdRows,
        errorRows,
        errors: errors as any,
        finishedAt: new Date(),
      },
    })

    return NextResponse.json({ 
      imported: createdRows, 
      errors: errorRows,
      products: newProducts,
      details: errors,
    }, { status: 201 })
  } catch (error) {
    console.error('Error importing historial:', error)
    return NextResponse.json({ error: 'Error al importar historial' }, { status: 500 })
  }
}

function parseHistorialRow(row: Record<string, string>) {
  const purchasePrice = Math.round((parseFloat(row['Precio compra'] || row['purchasePrice'] || row['Importe (€)'] || '0') || 0) * 100)
  const shippingCost = Math.round((parseFloat(row['Envío'] || row['shippingCost'] || '0') || 0) * 100)
  const repairCost = Math.round((parseFloat(row['Reparación'] || row['repairCost'] || '0') || 0) * 100)
  const accessoriesCost = Math.round((parseFloat(row['Accesorios'] || row['accessoriesCost'] || '0') || 0) * 100)
  const otherCosts = Math.round((parseFloat(row['Otros gastos'] || row['otherCosts'] || '0') || 0) * 100)
  const salePrice = row['Precio venta'] || row['salePrice'] ? Math.round((parseFloat(row['Precio venta'] || row['salePrice']) || 0) * 100) : null
  const saleFees = Math.round((parseFloat(row['Comisiones'] || row['saleFees'] || '0') || 0) * 100)

  // Map status string to ProductStatus
  const statusStr = row['Estado operación'] || row['status'] || row['Estado'] || 'SOLD'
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
    'Completada': 'SOLD',
    'Concluida': 'SOLD',
    'Concluida (según filtro previo)': 'SOLD',
    'Enviado / en curso': 'LISTED',
    'En tránsito / pendiente de entrega': 'LISTED',
  }
  const status = statusMap[statusStr] || 'SOLD'

  // Parse platform
  const platformStr = row['Plataforma compra'] || row['purchasePlatform'] || row['Plataforma'] || 'VINTED'
  const platformMap: Record<string, Platform> = {
    'VINTED': 'VINTED',
    'WALLAPOP': 'WALLAPOP',
    'EBAY': 'EBAY',
    'FACEBOOK_MARKETPLACE': 'FACEBOOK_MARKETPLACE',
    'CASH_CONVERTERS': 'CASH_CONVERTERS',
    'GAME': 'GAME',
    'CEC': 'CEC',
    'OTHER': 'OTHER',
    'Vinted': 'VINTED',
    'Wallapop': 'WALLAPOP',
  }
  const purchasePlatform = platformMap[platformStr] || 'VINTED'

  // Parse condition
  const conditionStr = row['Estado'] || row['condition'] || 'GOOD'
  const conditionMap: Record<string, Condition> = {
    'NEW': 'NEW', 'Nuevo': 'NEW', 'Mint': 'NEW', 'MINT': 'NEW',
    'LIKE_NEW': 'LIKE_NEW', 'Como nuevo': 'LIKE_NEW', 'Excellent': 'LIKE_NEW', 'EXCELLENT': 'LIKE_NEW',
    'GOOD': 'GOOD', 'Bueno': 'GOOD', 'Good': 'GOOD',
    'FAIR': 'FAIR', 'Regular': 'FAIR', 'Fair': 'FAIR',
    'POOR': 'POOR', 'Malo': 'POOR', 'Poor': 'POOR',
    'FOR_PARTS': 'FOR_PARTS', 'Para piezas': 'FOR_PARTS', 'Para partes': 'FOR_PARTS',
  }
  const condition = conditionMap[conditionStr] || 'GOOD'

  // Parse sale platform
  const salePlatformStr = row['Plataforma venta'] || row['salePlatform']
  const salePlatform = salePlatformStr ? (platformMap[salePlatformStr] || 'OTHER') : null

  // Parse dates
  const purchaseDate = row['Fecha compra'] || row['purchaseDate'] || row['Fecha'] 
    ? new Date(row['Fecha compra'] || row['purchaseDate'] || row['Fecha']) 
    : new Date()
  const saleDate = row['Fecha venta'] || row['saleDate'] 
    ? new Date(row['Fecha venta'] || row['saleDate']) 
    : null

  return {
    name: row['Producto'] || row['name'] || row['Artículo'] || '',
    model: row['Modelo'] || row['model'] || row['Categoría / sistema'] || '',
    variant: row['Variante'] || row['variant'] || null,
    capacity: row['Capacidad'] || row['capacity'] || null,
    edition: row['Edición'] || row['edition'] || null,
    condition,
    purchasePrice,
    shippingCost,
    repairCost,
    accessoriesCost,
    otherCosts,
    purchaseDate,
    purchasePlatform,
    status,
    salePrice,
    salePlatform,
    saleDate,
    saleFees,
    notes: row['Notas'] || row['notes'] || '',
    originalDescription: row['Artículo'] || row['Producto'] || '',
    costKnown: true,
    costEstimated: false,
  }
}