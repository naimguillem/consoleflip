import { NextRequest, NextResponse } from 'next/server'
import { priceResearchService } from '@/lib/retro/research'
import { z } from 'zod'

const searchSchema = z.object({
  title: z.string().optional(),
  platformFamily: z.string().optional(),
  modelCode: z.string().optional(),
  productCode: z.string().optional(),
  barcode: z.string().optional(),
  condition: z.string().optional(),
  region: z.string().optional(),
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().min(0).default(0),
})

// POST /api/retro/research/search
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validated = searchSchema.parse(body)

    return NextResponse.json({
      results: [
        { source: 'pricecharting', data: [], error: 'PriceCharting API no configurada - requiere API key comercial' },
        { source: 'ebay', data: [], error: 'eBay API requiere credenciales (App ID + Cert ID)' },
        { source: 'cex', data: [], error: 'CeX no tiene API pública - scraping no autorizado' },
        { source: 'wallapop', data: [], error: 'Wallapop no tiene API pública' },
        { source: 'vinted', data: [], error: 'Vinted no tiene API pública' },
        { source: 'retroindex', data: [], error: 'RetroIndex sin API pública' },
      ],
      totalResults: 0,
      message: 'Configura las API keys en variables de entorno para habilitar las búsquedas',
    })
  } catch (error) {
    console.error('Error en búsqueda de investigación:', error)
    return NextResponse.json(
      { error: 'Error en búsqueda de investigación' },
      { status: 500 }
    )
  }
}

// GET /api/retro/research/search
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const query = {
      title: searchParams.get('title') || undefined,
      platformFamily: searchParams.get('platformFamily') || undefined,
      modelCode: searchParams.get('modelCode') || undefined,
      productCode: searchParams.get('productCode') || undefined,
      barcode: searchParams.get('barcode') || undefined,
      condition: searchParams.get('condition') || undefined,
      region: searchParams.get('region') || undefined,
      limit: parseInt(searchParams.get('limit') || '20'),
      offset: parseInt(searchParams.get('offset') || '0'),
    }

    return NextResponse.json({
      results: [
        { source: 'pricecharting', data: [], error: 'PriceCharting API no configurada - requiere API key comercial' },
        { source: 'ebay', data: [], error: 'eBay API requiere credenciales (App ID + Cert ID)' },
        { source: 'cex', data: [], error: 'CeX no tiene API pública - scraping no autorizado' },
        { source: 'wallapop', data: [], error: 'Wallapop no tiene API pública' },
        { source: 'vinted', data: [], error: 'Vinted no tiene API pública' },
        { source: 'retroindex', data: [], error: 'RetroIndex sin API pública' },
      ],
      totalResults: 0,
      message: 'Configura las API keys en variables de entorno para habilitar las búsquedas',
    })
  } catch (error) {
    console.error('Error en búsqueda de investigación:', error)
    return NextResponse.json(
      { error: 'Error en búsqueda de investigación' },
      { status: 500 }
    )
  }
}