import { prisma } from '@/lib/prisma'
import { formatCurrency, formatPercent, groupByMonth } from '@/lib/calculations'
import { unstable_noStore } from 'next/cache'
import DashboardClient from './DashboardClient'

// Force dynamic rendering - this page must be server-rendered on each request
export const dynamic = 'force-dynamic'

// GET dashboard data (server-side)
async function getDashboardData() {
  // Find demo user by email
  const demoUser = await prisma.user.findUnique({
    where: { email: 'demo@consoleflip.com' },
    select: { id: true }
  })

  if (!demoUser) {
    return null
  }

  const userId = demoUser.id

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

  // Separate: Historical vs Current Stock
  const historicalPurchases = products.filter(p => p.status === 'HISTORICAL_PURCHASE')
  const historicalSales = products.filter(p => p.status === 'HISTORICAL_SALE' || p.status === 'SOLD')
  const currentStockProducts = products.filter(p => p.status === 'IN_INVENTORY' || p.status === 'LISTED')
  const pendingReconciliation = products.filter(p => p.status === 'PENDING_RECONCILIATION')
  const listedProducts = products.filter(p => p.status === 'LISTED')
  const inInventoryProducts = products.filter(p => p.status === 'IN_INVENTORY')
  const soldProducts = historicalSales

  // Historical metrics
  const totalProfitHistorical = soldProducts.reduce((sum, p) => sum + (p.profit || 0), 0)
  const totalInvestedHistorical = [...historicalPurchases, ...historicalSales].reduce((sum, p) => sum + p.totalCost, 0)
  const totalSalesHistorical = soldProducts.reduce((sum, p) => sum + (p.salePrice || 0), 0)
  const totalFeesHistorical = soldProducts.reduce((sum, p) => sum + (p.saleFees || 0), 0)

  // Current Stock metrics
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

  // Profit breakdown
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

  const monthlyInvested = [...historicalPurchases, ...historicalSales].map(p => ({
    date: new Date(p.purchaseDate),
    value: p.totalCost,
  }))

  const monthlySales = soldProducts
    .filter(p => p.saleDate)
    .map(p => ({
      date: new Date(p.saleDate!),
      value: p.salePrice || 0,
    }))

  const profitByMonth = groupByMonth(monthlyProfit, 12)
  const investedByMonth = groupByMonth(monthlyInvested, 12)
  const salesByMonth = groupByMonth(monthlySales, 12)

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
      saleDate: p.saleDate ? p.saleDate.toISOString() : null,
      purchaseDate: p.purchaseDate.toISOString(),
      isHistorical: p.isHistorical,
      costKnown: p.costKnown,
    }))

  return {
    historical: {
      totalProfit: totalProfitHistorical,
      totalInvested: totalInvestedHistorical,
      totalSales: totalSalesHistorical,
      totalFees: totalFeesHistorical,
      productsSold,
      avgProfitPerOp,
      profitability,
    },
    currentStock: {
      inventoryValue,
      investedInStock,
      productsForSale,
      productsInInventory,
      confirmedProfit,
      estimatedProfit,
      unknownProfitCount: unknownProfit,
    },
    pendingReconciliation: {
      count: pendingReconciliation.length,
      totalCost: pendingReconciliation.reduce((sum, p) => sum + p.totalCost, 0),
    },
    savedOpportunities,
    monthlyData,
    recentProducts,
    recentOpportunities: opportunities.slice(0, 5).map(o => ({
      ...o,
      detectionDate: o.detectionDate ? o.detectionDate.toISOString() : new Date().toISOString(),
    })),
  }
}

export default async function DashboardPage() {
  const data = await getDashboardData()

  if (!data) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
            <p className="text-[var(--muted-foreground)]">Usuario demo no configurado</p>
          </div>
        </div>
        <div className="text-center py-12">
          <p className="text-[var(--muted-foreground)]">Ejecuta el seed para crear el usuario demo</p>
        </div>
      </div>
    )
  }

  return <DashboardClient initialData={data} />
}