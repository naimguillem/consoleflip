import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { RetroCondition, Region, Confidence } from '@prisma/client'
import { calculateValuation, ValuationInput, ValuationConfig } from '@/lib/retro/valuation'

const valuationRequestSchema = z.object({
  consoleVariantId: z.string().optional(),
  gameVariantId: z.string().optional(),
  accessoryKey: z.string().optional(),
  condition: z.nativeEnum(RetroCondition).optional(),
  region: z.nativeEnum(Region).optional(),
  configOverrides: z.object({
    targetMarginPct: z.number().optional(),
    targetRoiPct: z.number().optional(),
    maxRiskPct: z.number().optional(),
    defaultShippingCost: z.number().optional(),
    defaultPlatformFee: z.number().optional(),
    defaultCleaningCost: z.number().optional(),
    defaultTestingCost: z.number().optional(),
    defaultRepairBudget: z.number().optional(),
    useMedianOverMean: z.boolean().optional(),
    requireMinSales: z.number().optional(),
    confidenceThreshold: z.nativeEnum(Confidence).optional(),
    excludeOutliers: z.boolean().optional(),
    outlierStdDev: z.number().optional(),
    preferredSources: z.array(z.string()).optional(),
    ignoredSources: z.array(z.string()).optional(),
  }).optional(),
})

// POST /api/retro/valuation - Calculate valuation
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validated = valuationRequestSchema.parse(body)

    // Validate at least one reference
    if (!validated.consoleVariantId && !validated.gameVariantId && !validated.accessoryKey) {
      return NextResponse.json({ error: 'Se requiere consoleVariantId, gameVariantId o accessoryKey' }, { status: 400 })
    }

    // Get user config
    const userConfig = await prisma.valuationConfig.findUnique({
      where: { userId: 'demo-user' }, // TODO: get from auth
    })

    // Merge config
    const config: ValuationConfig = {
      targetMarginPct: validated.configOverrides?.targetMarginPct ?? userConfig?.targetMarginPct ?? 35,
      targetRoiPct: validated.configOverrides?.targetRoiPct ?? userConfig?.targetRoiPct ?? 60,
      maxRiskPct: validated.configOverrides?.maxRiskPct ?? userConfig?.maxRiskPct ?? 25,
      defaultShippingCost: validated.configOverrides?.defaultShippingCost ?? userConfig?.defaultShippingCost ?? 550,
      defaultPlatformFee: validated.configOverrides?.defaultPlatformFee ?? userConfig?.defaultPlatformFee ?? 5,
      defaultCleaningCost: validated.configOverrides?.defaultCleaningCost ?? userConfig?.defaultCleaningCost ?? 300,
      defaultTestingCost: validated.configOverrides?.defaultTestingCost ?? userConfig?.defaultTestingCost ?? 200,
      defaultRepairBudget: validated.configOverrides?.defaultRepairBudget ?? userConfig?.defaultRepairBudget ?? 1000,
      useMedianOverMean: validated.configOverrides?.useMedianOverMean ?? userConfig?.useMedianOverMean ?? true,
      requireMinSales: validated.configOverrides?.requireMinSales ?? userConfig?.requireMinSales ?? 3,
      confidenceThreshold: validated.configOverrides?.confidenceThreshold ?? userConfig?.confidenceThreshold ?? 'MEDIUM',
      excludeOutliers: validated.configOverrides?.excludeOutliers ?? userConfig?.excludeOutliers ?? true,
      outlierStdDev: validated.configOverrides?.outlierStdDev ?? userConfig?.outlierStdDev ?? 2.0,
      preferredSources: validated.configOverrides?.preferredSources ?? (userConfig?.preferredSources as string[]) ?? ['vinted-sold', 'ebay-sold', 'cex-buyback', 'wallapop-sold'],
      ignoredSources: validated.configOverrides?.ignoredSources ?? (userConfig?.ignoredSources as string[]) ?? [],
      platformOverrides: (userConfig?.platformOverrides as Record<string, any>) || {},
    }

    // Build input
    const input: ValuationInput = {
      consoleVariantId: validated.consoleVariantId,
      gameVariantId: validated.gameVariantId,
      accessoryKey: validated.accessoryKey,
      condition: validated.condition,
      region: validated.region || 'PAL_ES',
    }

    // Calculate
    const result = await calculateValuation(input, config)

    // Cache result
    await prisma.valuationResult.upsert({
      where: {
        // Unique constraint would be on the combination, but we don't have one
        // Using a composite key approach
        id: 'temp', // Will be ignored by create
      },
      create: {
        consoleVariantId: validated.consoleVariantId,
        gameVariantId: validated.gameVariantId,
        accessoryKey: validated.accessoryKey,
        condition: validated.condition || 'GOOD',
        region: validated.region || 'PAL_ES',
        configSnapshot: config,
        ...result,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
      update: {
        configSnapshot: config,
        ...result,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    })

    return NextResponse.json(result)
  } catch (error) {
    console.error('Error calculating valuation:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Datos inválidos', details: error.issues }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error calculando valoración' }, { status: 500 })
  }
}

// GET /api/retro/valuation - Get cached valuation
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const consoleVariantId = searchParams.get('consoleVariantId')
    const gameVariantId = searchParams.get('gameVariantId')
    const accessoryKey = searchParams.get('accessoryKey')
    const condition = searchParams.get('condition') as any
    const region = searchParams.get('region') as any

    if (!consoleVariantId && !gameVariantId && !accessoryKey) {
      return NextResponse.json({ error: 'Se requiere al menos un ID de referencia' }, { status: 400 })
    }

    const where: any = {}
    if (consoleVariantId) where.consoleVariantId = consoleVariantId
    if (gameVariantId) where.gameVariantId = gameVariantId
    if (accessoryKey) where.accessoryKey = accessoryKey
    if (condition) where.condition = condition
    if (region) where.region = region
    where.expiresAt = { gte: new Date() }

    const result = await prisma.valuationResult.findFirst({
      where,
      orderBy: { calculatedAt: 'desc' },
    })

    if (!result) {
      return NextResponse.json({ error: 'No hay valoración cacheada válida' }, { status: 404 })
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error('Error fetching valuation:', error)
    return NextResponse.json({ error: 'Error obteniendo valoración' }, { status: 500 })
  }
}