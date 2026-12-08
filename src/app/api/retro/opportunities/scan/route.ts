import { NextRequest, NextResponse } from 'next/server'
import { OpportunityRadar, OpportunityScanner } from '@/lib/retro/opportunity'
import { z } from 'zod'

const scanSchema = z.object({
  minDiscountPct: z.number().min(0).max(100).optional(),
  maxPrice: z.number().positive().optional(),
  minConfidence: z.enum(['VERY_HIGH', 'HIGH', 'MEDIUM', 'LOW', 'VERY_LOW']).optional(),
  platforms: z.array(z.string()).optional(),
  conditions: z.array(z.string()).optional(),
  regions: z.array(z.string()).optional(),
  minPotentialProfit: z.number().min(0).optional(),
  minRoi: z.number().min(0).optional(),
  maxRisk: z.number().min(0).max(100).optional(),
})

// POST /api/retro/opportunities/scan
export async function POST(request: Request) {
  try {
    const body = await request.json()
    const validated = scanSchema.parse(body)

    // Ejecutar escaneo
    const opportunities = await OpportunityRadar.scanForOpportunities(validated)

    // Guardar oportunidades detectadas
    const saved = []
    for (const opp of opportunities) {
      try {
        const id = await OpportunityRadar.saveOpportunity(opp)
        saved.push({ id, title: opp.title })
      } catch (error) {
        console.error('Error saving opportunity:', error)
      }
    }

    return NextResponse.json({
      scanned: opportunities.length,
      saved: saved.length,
      opportunities: opportunities.slice(0, 10),
    })
  } catch (error) {
    console.error('Error scanning opportunities:', error)
    return NextResponse.json({ error: 'Error escaneando oportunidades' }, { status: 500 })
  }
}

// GET /api/retro/opportunities/scan - Get scan status
export async function GET(request: Request) {
  return NextResponse.json({
    status: 'ready',
    message: 'POST para iniciar escaneo',
    endpoints: {
      scan: 'POST /api/retro/opportunities/scan',
      list: 'GET /api/retro/opportunities',
    },
  })
}