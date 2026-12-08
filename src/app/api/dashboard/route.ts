import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { formatCurrency, formatPercent, groupByMonth } from '@/lib/calculations'
import { unstable_noStore } from 'next/cache'

// GET /api/dashboard - Get dashboard metrics
export async function GET(request: NextRequest) {
  unstable_noStore()

  try {
    const { searchParams } = new URL(request.url)
    const monthsBack = parseInt(searchParams.get('months') || '12')

    // Find demo user by email (not hardcoded ID)
    const demoUser = await prisma.user.findUnique({
      where: { email: 'demo@consoleflip.com' },
      select: { id: true }
    })

    if (!demoUser) {
      return NextResponse.json(
        { error: 'Usuario demo no encontrado. Ejecuta el seed.', code: 'USER_NOT_FOUND' },
        { status: 404 }
      )
    }

    const userId = demoUser.id
    console.log('[Dashboard] UserID:', userId)

    // Fetch all data in parallel
    const [products, opportunities] = await Promise.all([
      prisma.product.findMany({
        where: { userId },
        orderBy: { purchaseDate: 'asc' },
      }),
      prisma.opportunity.findMany({
        where: { userId },
        orderBy: { detectionDate: 'desc' },
      }),
    ])

    console.log('[Dashboard] Products:', products.length, 'Opportunities:', opportunities.length)

    // Calculate metrics
    const soldProducts = products.filter(p => p.status === 'SOLD')
    const inventoryProducts = products.filter(p => p.status !== 'SOLD' && p.status !== 'LOST')
    const listedProducts = products.filter(p => p.status === 'LISTED')

    const totalProfit = soldProducts.reduce((sum, p) => sum + (p.profit || 0), 0)
    const investedCapital = products.reduce((sum, p) => sum + p.totalCost, 0)
    const inventoryValue = inventoryProducts.reduce((sum, p) => sum + (p.salePrice || p.totalCost), 0)
    const productsForSale = listedProducts.length
    const productsSold = soldProducts.length
    const avgProfitPerOp = productsSold > 0 ? totalProfit / productsSold : 0
    const profitability = investedCapital > 0 ? (totalProfit / investedCapital) * 100 : 0
    const savedOpportunities = opportunities.filter(o => o.status === 'PENDING' || o.status === 'CONTACTING').length

    // Monthly data for charts
    const monthlyProfit = soldProducts
      .filter(p => p.saleDate)
      .map(p => ({
        date: new Date(p.saleDate!),
        value: p.profit || 0,
      }))

    const monthlyInvested = products.map(p => ({
      date: new Date(p.purchaseDate),
      value: p.totalCost,
    }))

    const profitByMonth = groupByMonth(monthlyProfit, monthsBack)
    const investedByMonth = groupByMonth(monthlyInvested, monthsBack)

    // Combine monthly data
    const monthlyData = profitByMonth.map(p => ({
      month: p.month,
      profit: p.value,
      invested: investedByMonth.find(i => i.month === p.month)?.value || 0,
    }))

    return NextResponse.json({
      totalProfit,
      investedCapital,
      inventoryValue,
      productsForSale,
      productsSold,
      avgProfitPerOp,
      profitability,
      savedOpportunities,
      monthlyData,
      recentOpportunities: opportunities.slice(0, 5),
    })
  } catch (error) {
    console.error('[Dashboard] Error fetching dashboard data:', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    const code = error instanceof Error && 'code' in error ? (error as any).code : 'UNKNOWN'
    return NextResponse.json(
      { error: 'Error al obtener datos del dashboard', details: message, code },
      { status: 500 }
    )
  }
}