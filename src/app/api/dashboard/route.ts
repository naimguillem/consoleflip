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

    // Separar: Histórico vs Stock Actual
    // Histórico: HISTORICAL_PURCHASE, HISTORICAL_SALE, SOLD (legacy)
    // Stock Actual: IN_INVENTORY, LISTED
    // Pendientes: PENDING_RECONCILIATION
    const historicalPurchases = products.filter(p => p.status === 'HISTORICAL_PURCHASE')
    const historicalSales = products.filter(p => p.status === 'HISTORICAL_SALE' || p.status === 'SOLD')
    const currentStockProducts = products.filter(p => p.status === 'IN_INVENTORY' || p.status === 'LISTED')
    const pendingReconciliation = products.filter(p => p.status === 'PENDING_RECONCILIATION')
    const listedProducts = products.filter(p => p.status === 'LISTED')
    const inInventoryProducts = products.filter(p => p.status === 'IN_INVENTORY')

    // Métricas HISTÓRICO (operaciones cerradas)
    // Solo compras históricas cuentan como capital invertido
    const totalInvestedHistorical = historicalPurchases.reduce((sum, p) => sum + p.totalCost, 0)
    // Solo ventas con estado SOLD (legacy) generan profit real
    const completedSales = products.filter(p => p.status === 'SOLD')
    const totalProfitHistorical = completedSales.reduce((sum, p) => sum + (p.profit || 0), 0)
    const totalSalesHistorical = historicalSales.reduce((sum, p) => sum + (p.salePrice || 0), 0)
    const totalFeesHistorical = historicalSales.reduce((sum, p) => sum + (p.saleFees || 0), 0)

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
    const productsSold = completedSales.length
    const avgProfitPerOp = productsSold > 0 ? totalProfitHistorical / productsSold : 0
    const profitability = totalInvestedHistorical > 0 ? (totalProfitHistorical / totalInvestedHistorical) * 100 : 0
    const savedOpportunities = opportunities.filter(o => o.status === 'PENDING' || o.status === 'CONTACTING').length

    // Beneficio confirmado vs estimado vs desconocido
    const confirmedProfit = completedSales
      .filter(p => p.costKnown && p.profit !== null)
      .reduce((sum, p) => sum + (p.profit || 0), 0)
    const estimatedProfit = currentStockProducts
      .filter(p => p.salePrice && !p.costKnown)
      .reduce((sum, p) => sum + ((p.salePrice || 0) - p.totalCost), 0)
    const unknownProfit = currentStockProducts
      .filter(p => !p.costKnown)
      .length

    // Monthly data for charts
    const monthlyProfit = completedSales
      .filter(p => p.saleDate)
      .map(p => ({
        date: new Date(p.saleDate!),
        value: p.profit || 0,
      }))

    const monthlyInvested = historicalPurchases.map(p => ({
      date: new Date(p.purchaseDate),
      value: p.totalCost,
    }))

    const monthlySales = historicalSales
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
      // Histórico (operaciones cerradas)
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
        confirmedProfit: historicalSales
          .filter(p => p.costKnown && p.profit !== null)
          .reduce((sum, p) => sum + (p.profit || 0), 0),
        estimatedProfit,
        unknownProfitCount: unknownProfit,
      },
      // Pendientes de reconciliación
      pendingReconciliation: {
        count: pendingReconciliation.length,
        totalCost: pendingReconciliation.reduce((sum, p) => sum + p.totalCost, 0),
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