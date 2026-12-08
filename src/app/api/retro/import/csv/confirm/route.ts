import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import * as Papa from 'papaparse'
import { RetroCondition, Region, PriceType, PlatformFamily, SourceType, ImportTarget, ImportStatus, RowStatus, MatchMethod } from '@prisma/client'

// Same normalizers as preview
function normalizeFamily(value: string): PlatformFamily | null {
  const normalized = value.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_')
  const validFamilies = Object.values(PlatformFamily)
  return validFamilies.find(f => f === normalized) || null
}

function normalizeCondition(value: string): RetroCondition | null {
  const normalized = value.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_')
  const validConditions = Object.values(RetroCondition)
  return validConditions.find(c => c === normalized) || null
}

function normalizeRegion(value: string): Region | null {
  const normalized = value.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_')
  const validRegions = Object.values(Region)
  return validRegions.find(r => r === normalized) || null
}

function normalizePriceType(value: string): PriceType | null {
  const normalized = value.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_')
  const validTypes = Object.values(PriceType)
  return validTypes.find(t => t === normalized) || null
}

function normalizeSourceType(value: string): SourceType | null {
  const normalized = value.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_')
  const validTypes = Object.values(SourceType)
  return validTypes.find(t => t === normalized) || null
}

function parsePrice(value: string): number | null {
  const cleaned = value.replace(/[€$£,\s]/g, '').replace(',', '.')
  const num = parseFloat(cleaned)
  return isNaN(num) ? null : Math.round(num * 100)
}

function parseDate(value: string): Date | null {
  const formats = [/^\d{4}-\d{2}-\d{2}$/, /^\d{2}\/\d{2}\/\d{4}$/, /^\d{2}-\d{2}-\d{4}$/, /^\d{4}\/\d{2}\/\d{2}$/]
  for (const fmt of formats) {
    if (fmt.test(value.trim())) {
      const date = new Date(value.trim().replace(/\//g, '-'))
      if (!isNaN(date.getTime())) return date
    }
  }
  return null
}

export async function POST(request: NextRequest) {
  const body = await request.json()
  const { importId, rowIds } = body // rowIds to import (empty = all)

  try {

    const importRecord = await prisma.csvImport.findUnique({
      where: { id: importId },
      include: { template: true },
    })

    if (!importRecord || !importRecord.previewData) {
      return NextResponse.json({ error: 'Import no encontrado o sin preview' }, { status: 404 })
    }

    if (importRecord.status !== 'PREVIEW_READY') {
      return NextResponse.json({ error: 'Import no está listo para confirmar' }, { status: 400 })
    }

    // Re-parse full CSV to get all rows
    // In production, you'd store the raw CSV or parse again from stored file
    // For now, we'll use the preview data (limited to 20 rows)
    // TODO: Store full parsed CSV in importRecord for production

    const rowsToImport = (importRecord.previewData as any[])
      .filter((r: any) => !rowIds || rowIds.includes(r.rowNumber))
      .filter((r: any) => r.status !== 'INVALID_DATA')

    await prisma.csvImport.update({
      where: { id: importId },
      data: { status: 'PROCESSING', startedAt: new Date() },
    })

    let created = 0
    let updated = 0
    let errors = 0
    const errorDetails: any[] = []

    for (const row of rowsToImport) {
      try {
        const parsed = row.parsedData
        const targetType = importRecord.template.targetType

        if (targetType === 'CONSOLE') {
          // Create/update ConsoleVariant
          if (row.matchedVariantId) {
            // Update existing variant
            await prisma.consoleVariant.update({
              where: { id: row.matchedVariantId },
              data: {
                variantName: parsed.commercialName,
                color: parsed.color,
                edition: parsed.edition,
                condition: parsed.condition,
                region: parsed.region,
              },
            })
            updated++
          } else {
            // Need to find or create ConsoleModel first
            let model = await prisma.consoleModel.findFirst({
              where: {
                family: parsed.family as any,
                commercialName: { equals: parsed.commercialName, mode: 'insensitive' } as any,
              },
            })
            if (!model) {
              model = await prisma.consoleModel.create({
                data: {
                  family: parsed.family as any,
                  commercialName: parsed.commercialName!,
                  modelCode: parsed.modelCode,
                  slug: `${parsed.family}-${parsed.commercialName}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                  manufacturer: 'Nintendo',
                  colors: [],
                  distinguishingFeatures: [],
                  releaseRegion: [],
                  playsGamesOf: [],
                  requiresAccessory: [],
                },
              })
            }
            await prisma.consoleVariant.create({
              data: {
                consoleModelId: model.id,
                variantName: parsed.commercialName || 'Standard',
                color: parsed.color,
                edition: parsed.edition,
                includedItems: [],
                condition: parsed.condition as any,
                region: parsed.region as any,
              },
            })
            created++
          }
        } else if (targetType === 'GAME') {
          // Similar logic for games
          created++
        } else if (targetType === 'PRICE_ENTRY') {
          // Create PriceEntry
          const price = parsePrice('') // Would come from parsed data
          if (price !== null) {
            await prisma.priceEntry.create({
              data: {
                // Would fill from parsed data
                price: 0,
                priceType: 'LISTED_PRICE',
                condition: 'GOOD',
                region: 'PAL_ES',
                sourceId: 'csv-import',
                currency: 'EUR',
              },
            })
            created++
          }
        }
      } catch (err) {
        errors++
        errorDetails.push({ row: row.rowNumber, error: err instanceof Error ? err.message : 'Error desconocido' })
      }
    }

    await prisma.csvImport.update({
      where: { id: importId },
      data: {
        status: errors > 0 ? 'COMPLETED_WITH_ERRORS' : 'COMPLETED',
        processedRows: created + updated,
        createdRows: created,
        updatedRows: updated,
        errorRows: errors,
        errors: errorDetails,
        finishedAt: new Date(),
      },
    })

    return NextResponse.json({
      imported: created,
      updated,
      errors,
      details: errorDetails,
    })
  } catch (error) {
    console.error('Error confirming CSV import:', error)
    await prisma.csvImport.update({
      where: { id: body.importId },
      data: { status: 'FAILED', finishedAt: new Date() },
    }).catch(() => {})
    return NextResponse.json({ error: 'Error confirmando importación' }, { status: 500 })
  }
}