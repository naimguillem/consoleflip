import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import * as Papa from 'papaparse'
import { RetroCondition, Region, PriceType, PlatformFamily, ImportTarget, SourceType, Condition } from '@prisma/client'
import { z } from 'zod'

// Validation
const previewSchema = z.object({
  templateId: z.string(),
  file: z.instanceof(File),
})

// Field normalizers
function normalizeFamily(value: string): PlatformFamily | null {
  const normalized = value.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_')
  const validFamilies = Object.values(PlatformFamily)
  const match = validFamilies.find(f => f === normalized)
  return match || null
}

function normalizeCondition(value: string): RetroCondition | null {
  const normalized = value.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_')
  const validConditions = Object.values(RetroCondition)
  const match = validConditions.find(c => c === normalized)
  return match || null
}

function normalizeRegion(value: string): Region | null {
  const normalized = value.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_')
  const validRegions = Object.values(Region)
  const match = validRegions.find(r => r === normalized)
  return match || null
}

function normalizePriceType(value: string): PriceType | null {
  const normalized = value.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_')
  const validTypes = Object.values(PriceType)
  const match = validTypes.find(t => t === normalized)
  return match || null
}

function normalizeSourceType(value: string): SourceType | null {
  const normalized = value.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_')
  const validTypes = Object.values(SourceType)
  const match = validTypes.find(t => t === normalized)
  return match || null
}

function parsePrice(value: string): number | null {
  const cleaned = value.replace(/[€$£,\s]/g, '').replace(',', '.')
  const num = parseFloat(cleaned)
  return isNaN(num) ? null : Math.round(num * 100) // Convert to cents
}

function parseDate(value: string): Date | null {
  const formats = [
    /^\d{4}-\d{2}-\d{2}$/,           // YYYY-MM-DD
    /^\d{2}\/\d{2}\/\d{4}$/,         // DD/MM/YYYY
    /^\d{2}-\d{2}-\d{4}$/,           // DD-MM-YYYY
    /^\d{4}\/\d{2}\/\d{2}$/,         // YYYY/MM/DD
  ]
  for (const fmt of formats) {
    if (fmt.test(value.trim())) {
      const date = new Date(value.trim().replace(/\//g, '-'))
      if (!isNaN(date.getTime())) return date
    }
  }
  return null
}

// Match console variant by modelCode/color/condition/region
async function matchConsoleVariant(row: any, template: any): Promise<{ variantId: string | null; confidence: number; method: string }> {
  // Exact modelCode match
  if (row.codigoModelo || row.modelCode) {
    const code = (row.codigoModelo || row.modelCode).trim()
    const model = await prisma.consoleModel.findFirst({
      where: { modelCode: { equals: code, mode: 'insensitive' } as any },
      include: { variants: true },
    })
    if (model) {
      const variant = (model as any).variants?.find((v: any) =>
        (!row.color || !v.color || v.color.toLowerCase() === row.color.toLowerCase()) &&
        v.condition === (normalizeCondition(row.estado || row.condition) || RetroCondition.GOOD) &&
        v.region === (normalizeRegion(row.region) || Region.PAL_ES)
      )
      if (variant) return { variantId: variant.id, confidence: 0.95, method: 'EXACT_CODE' }
    }
  }

  // Fuzzy commercialName match
  if (row.nombreComercial || row.commercialName) {
    const name = (row.nombreComercial || row.commercialName).trim().toLowerCase()
    const models = await prisma.consoleModel.findMany({
      where: { commercialName: { contains: name, mode: 'insensitive' } as any },
      include: { variants: true },
    })
    for (const model of models) {
      const variant = (model as any).variants?.find((v: any) =>
        (!row.color || !v.color || v.color.toLowerCase() === row.color.toLowerCase()) &&
        v.condition === (normalizeCondition(row.estado || row.condition) || RetroCondition.GOOD) &&
        v.region === (normalizeRegion(row.region) || Region.PAL_ES)
      )
      if (variant) return { variantId: variant.id, confidence: 0.8, method: 'FUZZY_MODEL' }
    }
  }

  return { variantId: null, confidence: 0, method: 'NONE' }
}

// Match game variant by productCode/title/condition/region
async function matchGameVariant(row: any, template: any): Promise<{ variantId: string | null; confidence: number; method: string }> {
  // Exact productCode/barcode
  if (row.codigoProducto || row.productCode || row.codigoBarras || row.barcode) {
    const code = (row.codigoProducto || row.productCode || row.codigoBarras || row.barcode).trim()
    const game = await prisma.game.findFirst({
      where: {
        OR: [
          { productCode: { equals: code, mode: 'insensitive' } as any },
          { barcode: { equals: code, mode: 'insensitive' } as any },
        ],
      },
      include: { variants: true },
    })
    if (game) {
      const variant = (game as any).variants?.find((v: any) =>
        v.condition === (normalizeCondition(row.estado || row.condition) || RetroCondition.CIB) &&
        v.region === (normalizeRegion(row.region) || Region.PAL_ES)
      )
      if (variant) return { variantId: variant.id, confidence: 0.95, method: 'EXACT_CODE' }
    }
  }

  // Fuzzy title match
  if (row.titulo || row.title) {
    const title = (row.titulo || row.title).trim().toLowerCase()
    const games = await prisma.game.findMany({
      where: { normalizedTitle: { contains: title } as any },
      include: { variants: true },
    })
    for (const game of games) {
      const variant = (game as any).variants?.find((v: any) =>
        v.condition === (normalizeCondition(row.estado || row.condition) || RetroCondition.CIB) &&
        v.region === (normalizeRegion(row.region) || Region.PAL_ES)
      )
      if (variant) return { variantId: variant.id, confidence: 0.75, method: 'FUZZY_TITLE' }
    }
  }

  return { variantId: null, confidence: 0, method: 'NONE' }
}

// Main preview handler
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File
    const templateId = formData.get('templateId') as string

    if (!file || !templateId) {
      return NextResponse.json({ error: 'Faltan file o templateId' }, { status: 400 })
    }

    const template = await prisma.csvImportTemplate.findUnique({ where: { id: templateId } })
    if (!template) {
      return NextResponse.json({ error: 'Template no encontrado' }, { status: 404 })
    }

    const text = await file.text()
    const results = Papa.parse(text, { header: true, skipEmptyLines: true })

    if (results.errors.length > 0) {
      console.warn('CSV parse warnings:', results.errors)
    }

    const previewRows = []
    const targetType = template.targetType

    for (let i = 0; i < Math.min(results.data.length, 20); i++) {
      const row = results.data[i] as Record<string, string>
      const rawData = { ...row }
      let status: 'MATCHED' | 'NEW_CONSOLE' | 'NEW_GAME' | 'NEW_VARIANT' | 'AMBIGUOUS' | 'INVALID_DATA' | 'PENDING' | 'SKIPPED' | 'IMPORTED' | 'ERROR' = 'INVALID_DATA'
      let matchedConsoleId: string | null = null
      let matchedGameId: string | null = null
      let matchedVariantId: string | null = null
      let matchConfidence = 0
      let matchMethod = 'NONE'
      let errorMessage: string | null = null

      // Validate required columns
      const requiredColumns = (template.requiredColumns as string[]) || []
      const missingRequired = requiredColumns.filter((col: string) => !row[col] || row[col].trim() === '')
      if (missingRequired.length > 0) {
        status = 'INVALID_DATA'
        errorMessage = `Columnas requeridas faltantes: ${missingRequired.join(', ')}`
      } else {
        if (targetType === ImportTarget.CONSOLE) {
          const match = await matchConsoleVariant(row, template)
          if (match.variantId) {
            matchedVariantId = match.variantId
            matchedConsoleId = (await prisma.consoleVariant.findUnique({ where: { id: match.variantId }, select: { consoleModelId: true } }))?.consoleModelId || null
            status = 'MATCHED'
            matchConfidence = match.confidence
            matchMethod = match.method
          } else {
            status = 'NEW_VARIANT'
            matchConfidence = 0
          }
        } else if (targetType === ImportTarget.GAME) {
          const match = await matchGameVariant(row, template)
          if (match.variantId) {
            matchedVariantId = match.variantId
            matchedGameId = (await prisma.gameVariant.findUnique({ where: { id: match.variantId }, select: { gameId: true } }))?.gameId || null
            status = 'MATCHED'
            matchConfidence = match.confidence
            matchMethod = match.method
          } else {
            status = 'NEW_GAME'
            matchConfidence = 0
          }
        } else if (targetType === ImportTarget.PRICE_ENTRY) {
          status = 'PENDING' // Price entries don't match, they create new
        }
      }

      previewRows.push({
        rowNumber: i + 1,
        rawData,
        parsedData: {
          family: normalizeFamily(row.familia || row.family)?.toString(),
          commercialName: row.nombreComercial || row.commercialName,
          modelCode: row.codigoModelo || row.modelCode,
          color: row.color,
          edition: row.edicion || row.edition,
          condition: normalizeCondition(row.estado || row.condition)?.toString(),
          region: normalizeRegion(row.region)?.toString(),
          price: parsePrice(row.precio || row.price),
          priceType: normalizePriceType(row.tipoPrecio || row.priceType)?.toString(),
          source: normalizeSourceType(row.fuente || row.source)?.toString(),
          date: parseDate(row.fecha || row.date)?.toISOString(),
          notes: row.notas || row.notes,
        },
        status,
        matchedConsoleId,
        matchedGameId,
        matchedVariantId,
        matchConfidence,
        matchMethod,
        errorMessage,
      })
    }

    // Create import record with preview
    const importRecord = await prisma.csvImport.create({
      data: {
        templateId,
        userId: 'demo-user', // TODO: get from auth
        fileName: file.name,
        fileSize: file.size,
        totalRows: results.data.length,
        previewData: previewRows,
        status: 'PREVIEW_READY',
      },
    })

    return NextResponse.json({
      importId: importRecord.id,
      totalRows: results.data.length,
      previewRows,
    })
  } catch (error) {
    console.error('Error previewing CSV:', error)
    return NextResponse.json({ error: 'Error procesando CSV' }, { status: 500 })
  }
}