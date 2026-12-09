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

    // Separar: Histórico (isHistorical=true) vs Stock Actual (status IN_INVENTORY/LISTED)
    const historicalProducts = products.filter(p => p.isHistorical === true)
    const soldProducts = historicalProducts.filter(p => p.status === 'SOLD')
    const currentStockProducts = products.filter(p => p.status === 'IN_INVENTORY' || p.status === 'LISTED')
    const listedProducts = products.filter(p => p.status === 'LISTED')
    const inInventoryProducts = products.filter(p => p.status === 'IN_INVENTORY')

    // Métricas HISTÓRICO (solo productos marcados como históricos)
    const totalProfitHistorical = soldProducts.reduce((sum, p) => sum + (p.profit || 0), 0)
    const totalInvestedHistorical = historicalProducts.reduce((sum, p) => sum + p.totalCost, 0)
    const totalSalesHistorical = soldProducts.reduce((sum, p) => sum + (p.salePrice || 0), 0)
    const totalFeesHistorical = soldProducts.reduce((sum, p) => sum + (p.saleFees || 0), 0)

    // Métricas STOCK ACTUAL
    // inventoryValue: precio de venta estimado si está en venta, sino coste total
    const inventoryValue = currentStockProducts.reduce((sum, p) => {
      if (p.status === 'LISTED' && p.salePrice) {
        return sum + p.salePrice
      }
      return sum + p.totalCost
    }, 0)
    const investedInStock = currentStockProducts.reduce((sum, p) => sum + p.totalCost, 0)
    const productsForSale = listedProducts.length
    const productsInInventory = inInventoryProducts.length
    const productsSold = soldProducts.length
    const avgProfitPerOp = productsSold > 0 ? totalProfitHistorical / productsSold : 0
    const profitability = totalInvestedHistorical > 0 ? (totalProfitHistorical / totalInvestedHistorical) * 100 : 0
    const savedOpportunities = opportunities.filter(o => o.status === 'PENDING' || o.status === 'CONTACTING').length

    // Beneficio confirmado vs estimado vs desconocido
    const confirmedProfit = soldProducts
      .filter(p => p.costKnown && p.profit !== null)
      .reduce((sum, p) => sum + (p.profit || 0), 0)
    const estimatedProfit = currentStockProducts
      .filter(p => p.salePrice && !p.costKnown)
      .reduce((sum, p) => sum + ((p.salePrice || 0) - p.totalCost), 0)
    const unknownProfit = currentStockProducts
      .filter(p => !p.costKnown)
      .length

    // Monthly data for charts
    const monthlyProfit = soldProducts
      .filter(p => p.saleDate)
      .map(p => ({
        date: new Date(p.saleDate!),
        value: p.profit || 0,
      }))

    const monthlyInvested = historicalProducts.map(p => ({
      date: new Date(p.purchaseDate),
      value: p.totalCost,
    }))

    const monthlySales = soldProducts
      .filter(p => p.saleDate)
      .map(p => ({
        date: new Date(p.saleDate!),
        value: p.salePrice || 0,
      }))

    const profitByMonth = groupByMonth(monthlyProfit, monthsBack)
    const investedByMonth = groupByMonth(monthlyInvested, monthsBack)
    const salesByMonth = groupByMonth(monthlySales, monthsBack)

    // Combine monthly data
    const monthlyData = profitByMonth.map(p => ({
      month: p.month,
      profit: p.value,
      invested: investedByMonth.find(i => i.month === p.month)?.value || 0,
      sales: salesByMonth.find(s => s.month === p.month)?.value || 0,
    }))

    // Recent products for activity feed
    const recentProducts = [...products]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 10)
      .map(p => ({
        id: p.id,
        name: p.name,
        model: p.model,
        status: p.status,
        profit: p.profit,
        saleDate: p.saleDate,
        purchaseDate: p.purchaseDate,
        isHistorical: p.isHistorical,
        costKnown: p.costKnown,
      }))

    return NextResponse.json({
      // Histórico (operaciones marcadas como históricas)
      historical: {
        totalProfit: totalProfitHistorical,
        totalInvested: totalInvestedHistorical,
        totalSales: totalSalesHistorical,
        totalFees: totalFeesHistorical,
        productsSold,
        avgProfitPerOp,
        profitability,
      },
      // Stock actual
      currentStock: {
        inventoryValue,
        investedInStock,
        productsForSale,
        productsInInventory,
        confirmedProfit,
        estimatedProfit,
        unknownProfitCount: unknownProfit,
      },
      // Oportunidades
      savedOpportunities,
      // Gráficos
      monthlyData,
      // Actividad reciente
      recentProducts,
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