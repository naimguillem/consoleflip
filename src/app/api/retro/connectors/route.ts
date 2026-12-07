import { NextRequest, NextResponse } from 'next/server'
import { connectorRegistry } from '@/lib/retro/connectors/registry'
import { z } from 'zod'

// GET /api/retro/connectors - List all connectors
export async function GET(request: NextRequest) {
  try {
    const connectors = connectorRegistry.list().map(c => ({
      slug: c.slug,
      name: c.name,
      type: c.getConfig().type,
      isActive: c.getConfig().isActive,
      rateLimit: c.rateLimit,
      config: {
        baseUrl: c.getConfig().baseUrl,
        requiresAuth: c.getConfig().requiresAuth,
        license: c.getConfig().license,
      },
    }))

    return NextResponse.json({ connectors })
  } catch (error) {
    console.error('Error fetching connectors:', error)
    return NextResponse.json({ error: 'Error al obtener conectores' }, { status: 500 })
  }
}

// POST /api/retro/connectors - Register new connector (e.g., eBay with credentials)
const registerSchema = z.object({
  type: z.enum(['ebay']),
  credentials: z.object({
    appId: z.string().min(1),
    certId: z.string().min(1),
    useSandbox: z.boolean().optional(),
  }),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validated = registerSchema.parse(body)

    if (validated.type === 'ebay') {
      // Importar dinámicamente para evitar dependencias circulares
      const { EbayConnector } = await import('@/lib/retro/connectors/ebay')
      const { connectorRegistry } = await import('@/lib/retro/connectors/registry')

      const { appId, certId, useSandbox } = validated.credentials
      const connector = new (await import('@/lib/retro/connectors/ebay')).EbayConnector(
        appId,
        certId,
        validated.credentials.useSandbox ?? false
      )

      // Test connection
      const connected = await connector.testConnection()
      if (!connected) {
        return NextResponse.json({ error: 'No se pudo conectar con eBay API' }, { status: 400 })
      }

      // Registrar
      const { connectorRegistry: registry } = await import('@/lib/retro/connectors/registry')
      registry.register(connector)

      return NextResponse.json({ 
        success: true, 
        connector: {
          slug: 'ebay-sold',
          name: 'eBay Sold Listings',
          type: 'MARKETPLACE_SOLD',
        }
      }, { status: 201 })
    }

    return NextResponse.json({ error: 'Tipo de conector no soportado' }, { status: 400 })
  } catch (error) {
    console.error('Error registering connector:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Datos inválidos', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error al registrar conector' }, { status: 500 })
  }
}