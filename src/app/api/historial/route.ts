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
        templateId: 'historial-default',
        fileName: file.name,
        fileSize: file.size,
        status: 'PROCESSING',
      },
    })

    // Detectar si es Excel (.xlsx, .xls) o CSV
    const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls')
    let allRows: Record<string, string>[] = []
    let csvErrors: any[] = []

    if (isExcel) {
      // Parsear Excel con xlsx
      const XLSX = await import('xlsx')
      const buffer = await file.arrayBuffer()
      const wb = XLSX.read(buffer, { type: 'array' })

      // Solo procesar hojas "Compras" y "Ventas" — saltar "Resumen" y "Todas operaciones" (duplicados)
      const sheetsToProcess = wb.SheetNames.filter(name => name === 'Compras' || name === 'Ventas')
      
      for (const sheetName of sheetsToProcess) {
        const ws = wb.Sheets[sheetName]
        if (!ws['!ref']) continue
        const range = XLSX.utils.decode_range(ws['!ref'])
        
        // Obtener headers de la primera fila
        const headers: string[] = []
        for (let C = range.s.c; C <= range.e.c; ++C) {
          const cell = ws[XLSX.utils.encode_cell({r: 0, c: C})]
          headers.push(cell ? cell.v : `col${C}`)
        }

        for (let R = 1; R <= range.e.r; ++R) {
          const row: Record<string, string> = {}
          for (let C = range.s.c; C <= range.e.c; ++C) {
            const cell = ws[XLSX.utils.encode_cell({r: R, c: C})]
            row[headers[C]] = cell ? String(cell.v) : ''
          }
          row._sourceSheet = sheetName
          allRows.push(row)
        }
      }
    } else {
      // CSV fallback
      const text = await file.text()
      const results = Papa.parse(text, {
        header: true,
        skipEmptyLines: true,
      })
      if (results.errors.length > 0) {
        console.warn('CSV parse warnings:', results.errors)
      }
      allRows = results.data as Record<string, string>[]
    }

    if (csvErrors.length > 0) {
      console.warn('CSV parse warnings:', csvErrors)
    }

    const totalRows = allRows.length

    // Preview mode - no confirm
    if (!confirm) {
      const previewData = allRows.slice(0, 10).map((row, index) => ({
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

    for (let i = 0; i < allRows.length; i++) {
      const row = allRows[i]
      const rowNumber = i + 1

      try {
        const parsed = parseHistorialRow(row)
        
        // Validar datos mínimos
        if (!parsed.name || !parsed.model || !parsed.purchasePrice) {
          throw new Error('Faltan campos obligatorios (nombre, modelo, precio compra)')
        }

        // Check duplicate (idempotency) - hash por operación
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
          errors.push({ row: rowNumber, error: 'Duplicado detectado (idempotencia)', rawData: row })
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
  // ===== COLUMNAS EXCEL REAL (Vinted/Wallapop) =====
  // 'Plataforma', 'Tipo de operación', 'Estado', 'Artículo', 'Importe (€)', 'Categoría / sistema', 'Fecha', 'Página / referencia'
  
  const platformStr = row['Plataforma'] || row['Plataforma compra'] || 'VINTED'
  const operationType = row['Tipo de operación'] || row['Tipo operación'] || '' // 'Compra' | 'Venta'
  const statusStr = row['Estado'] || row['Estado operación'] || row['status'] || ''
  const article = row['Artículo'] || row['Producto'] || row['name'] || ''
  const amount = parseFloat(row['Importe (€)'] || row['Importe'] || row['Precio compra'] || row['purchasePrice'] || '0') || 0
  const category = row['Categoría / sistema'] || row['Modelo'] || row['model'] || ''
  const dateStr = row['Fecha'] || row['Fecha compra'] || row['purchaseDate'] || ''
  const pageRef = row['Página / referencia'] || row['pageRef'] || ''

  // --- Importe en céntimos ---
  const purchasePrice = Math.round(amount * 100)

  // --- Costes adicionales (no existen en Excel → 0) ---
  const shippingCost = 0
  const repairCost = 0
  const accessoriesCost = 0
  const otherCosts = 0

  // --- Venta (no hay columnas en Excel → null) ---
  const salePrice = null
  const saleFees = 0
  const saleDate = null
  const salePlatform = null

  // --- Mapear TIPO DE OPERACIÓN ---
  // 'Compra' → compra, 'Venta' → venta
  const isPurchase = operationType.toLowerCase().includes('compra')
  const isSale = operationType.toLowerCase().includes('venta')

  // --- Mapear ESTADO ---
  // IMPORTANTE: Las operaciones históricas NO afectan al stock actual.
  // Usamos estados históricos que NO implican stock actual.
  let status: 'IN_INVENTORY' | 'LISTED' | 'SOLD' | 'RETURNED' | 'LOST' | 'HISTORICAL_PURCHASE' | 'HISTORICAL_SALE' = 'HISTORICAL_PURCHASE'
  
  if (isPurchase) {
    // Compras históricas: registramos como HISTORICAL_PURCHASE
    // NO van a stock actual. El usuario decidirá luego qué sigue en stock via reconciliación.
    const normalizedStatus = statusStr.toLowerCase()
    if (normalizedStatus.includes('devuelta') || normalizedStatus.includes('cancelad')) {
      status = 'LOST' // Compra cancelada/devuelta
    } else {
      status = 'HISTORICAL_PURCHASE' // Compra histórica, no implica stock actual
    }
  } else if (isSale) {
    // Ventas históricas: registramos como HISTORICAL_SALE
    // No afectan al stock actual (ya se vendieron en el pasado)
    const normalizedStatus = statusStr.toLowerCase()
    if (normalizedStatus.includes('completad')) {
      status = 'HISTORICAL_SALE'
    } else if (normalizedStatus.includes('enviad') || normalizedStatus.includes('tránsito') || normalizedStatus.includes('pendiente')) {
      status = 'HISTORICAL_SALE' // Ventas en tránsito también son históricas
    } else {
      status = 'HISTORICAL_SALE' // Por defecto venta = completada
    }
  } else {
    // Fallback: mapeo legacy
    const statusMap: Record<string, 'IN_INVENTORY' | 'LISTED' | 'SOLD' | 'RETURNED' | 'LOST' | 'HISTORICAL_PURCHASE' | 'HISTORICAL_SALE'> = {
      'SOLD': 'HISTORICAL_SALE', 'LISTED': 'LISTED', 'IN_INVENTORY': 'IN_INVENTORY',
      'RETURNED': 'RETURNED', 'LOST': 'LOST', 'CANCELLED': 'LOST',
      'Vendido': 'HISTORICAL_SALE', 'En venta': 'LISTED', 'En inventario': 'IN_INVENTORY',
      'Devuelto': 'RETURNED', 'Perdido': 'LOST', 'Cancelado': 'LOST',
      'Completada': 'HISTORICAL_SALE', 'Concluida': 'HISTORICAL_PURCHASE',
      'Concluida (según filtro previo)': 'HISTORICAL_PURCHASE',
      'Enviado / en curso': 'LISTED', 'En tránsito / pendiente de entrega': 'LISTED',
    }
    status = statusMap[statusStr] || 'HISTORICAL_PURCHASE'
  }

  // --- Parsear PLATAFORMA ---
  const platformMap: Record<string, Platform> = {
    'VINTED': 'VINTED', 'WALLAPOP': 'WALLAPOP', 'EBAY': 'EBAY',
    'FACEBOOK_MARKETPLACE': 'FACEBOOK_MARKETPLACE', 'CASH_CONVERTERS': 'CASH_CONVERTERS',
    'GAME': 'GAME', 'CEC': 'CEC', 'OTHER': 'OTHER',
    'Vinted': 'VINTED', 'Wallapop': 'WALLAPOP',
  }
  const purchasePlatform = platformMap[platformStr] || 'VINTED'

  // --- Parsear CONDICIÓN (desde categoría/artículo si no hay columna) ---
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

  // --- Parsear FECHAS ---
  let purchaseDate: Date
  if (dateStr && dateStr.trim()) {
    // Formatos: '02 oct 2026', '2026-10-02', '02/10/2026', etc.
    const parsed = new Date(dateStr)
    purchaseDate = isNaN(parsed.getTime()) ? new Date() : parsed
  } else {
    purchaseDate = new Date() // Si no hay fecha, hoy
  }

  // --- Detectar LOTES en descripción con nivel de confianza ---
  const articleLower = article.toLowerCase()
  
  // Reglas de detección con pesos de confianza
  const lotRules = [
    { pattern: /\blote\b/i, weight: 0.9, label: 'palabra "lote"' },
    { pattern: /\bpack\b/i, weight: 0.85, label: 'palabra "pack"' },
    { pattern: /\bpaquete\b/i, weight: 0.85, label: 'palabra "paquete"' },
    { pattern: /\bpack de\b/i, weight: 0.9, label: '"pack de"' },
    { pattern: /\bconjunto\b/i, weight: 0.8, label: 'palabra "conjunto"' },
    { pattern: /\+\s*\d+/i, weight: 0.75, label: 'formato "+ N"' },
    { pattern: /\b\d+\s*en\s*1\b/i, weight: 0.8, label: '"N en 1"' },
    { pattern: /\b\d+\s*articulos?\b/i, weight: 0.7, label: '"N articulos"' },
    { pattern: /\b\d+\s*juegos?\b/i, weight: 0.6, label: '"N juegos"' },
    { pattern: /\b\d+\s*consolas?\b/i, weight: 0.6, label: '"N consolas"' },
    { pattern: /\by\s+(?!un\b|una\b|el\b|la\b)/i, weight: 0.3, label: '"y" entre items' }, // baja confianza para "y"
  ]
  
  let lotConfidence = 0
  const matchedRules: string[] = []
  
  for (const rule of lotRules) {
    if (rule.pattern.test(article)) {
      lotConfidence = Math.max(lotConfidence, rule.weight)
      matchedRules.push(rule.label)
    }
  }
  
  // Umbral para considerar lote (0.5 = confianza media)
  const isLot = lotConfidence >= 0.5
  
  // Nivel de confianza legible
  let confidenceLevel: 'ALTA' | 'MEDIA' | 'BAJA' | 'NINGUNA'
  if (lotConfidence >= 0.8) confidenceLevel = 'ALTA'
  else if (lotConfidence >= 0.5) confidenceLevel = 'MEDIA'
  else if (lotConfidence > 0) confidenceLevel = 'BAJA'
  else confidenceLevel = 'NINGUNA'

  return {
    name: article,
    model: category,
    variant: null,
    capacity: null,
    edition: null,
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
    notes: `Página/ref: ${pageRef}${isLot ? ` | LOTE DETECTADO (${confidenceLevel}: ${matchedRules.join(', ')})` : ''}`,
    originalDescription: article,
    costKnown: true,
    costEstimated: false,
    operationType: isPurchase ? 'PURCHASE' : (isSale ? 'SALE' : 'UNKNOWN'),
    // Metadatos de lote para reconciliación
    ...(isLot ? {
      lotDetection: {
        confidence: lotConfidence,
        confidenceLevel,
        matchedRules,
        suggested: true, // Pendiente de confirmación del usuario
      }
    } : {}),
  }
}