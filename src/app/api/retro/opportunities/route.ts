import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { OpportunityRadar } from '@/lib/retro/opportunity'
import { OpportunityStatus, OpportunityRating } from '@prisma/client'

const opportunityFiltersSchema = z.object({
  status: z.enum(['PENDING', 'CONTACTING', 'BOUGHT', 'DISCARDED', 'EXPIRED']).optional(),
  rating: z.enum(['GOOD', 'QUESTIONABLE', 'NOT_PROFITABLE', 'UNKNOWN']).optional(),
  platform: z.string().optional(),
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
})

// GET /api/retro/opportunities
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const filters = {
      status: searchParams.get('status') as any,
      rating: searchParams.get('rating') as any,
      platform: searchParams.get('platform') || undefined,
      limit: parseInt(searchParams.get('limit') || '50'),
      offset: parseInt(searchParams.get('offset') || '0'),
    }

    const validated = opportunityFiltersSchema.parse(filters)

    const { opportunities, total } = await OpportunityRadar.getSavedOpportunities(validated)

    return NextResponse.json({ opportunities, total })
  } catch (error) {
    console.error('Error fetching opportunities:', error)
    return NextResponse.json({ error: 'Error al obtener oportunidades' }, { status: 500 })
  }
}

// POST /api/retro/opportunities
export async function POST(request: Request) {
  try {
    const body = await request.json()
    
    // Validar datos mínimos
    const requiredFields = ['title', 'platform', 'listedPrice', 'condition', 'region', 'sourceUrl']
    for (const field of ['title', 'platform', 'listedPrice', 'condition', 'region', 'sourceUrl']) {
      if (!body[field]) {
        return NextResponse.json({ error: `Campo requerido: ${field}` }, { status: 400 })
      }
    }

    // Crear oportunidad con análisis automático
    const opportunityId = await OpportunityRadar.saveOpportunity({
      id: `opp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      title: body.title,
      platform: body.platform,
      condition: body.condition,
      region: body.region,
      listedPrice: body.listedPrice,
      currency: 'EUR',
      source: 'manual',
      sourceUrl: body.sourceUrl,
      sourceReference: `manual-${Date.now()}`,
      detectionDate: new Date(),
      marketValue: body.estimatedMarketPrice || body.listedPrice * 1.5,
      marketValueLow: 0,
      marketValueHigh: 0,
      confidence: 'MEDIUM',
      comparableCount: 0,
      sourcesUsed: [],
      warnings: [],
      maxBuyPrice: 0,
      recommendedBuy: 0,
      estimatedSellPrice: body.estimatedMarketPrice || body.listedPrice * 1.5,
      estimatedProfit: 0,
      estimatedMargin: 0,
      roi: 0,
      risks: [],
    })

    return NextResponse.json({ success: true, opportunityId }, { status: 201 })
  } catch (error) {
    console.error('Error creating opportunity:', error)
    return NextResponse.json({ error: 'Error al crear oportunidad' }, { status: 500 })
  }
}