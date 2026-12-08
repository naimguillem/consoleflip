export interface Product {
  id: string
  name: string
  model: string
  variant?: string
  capacity?: string
  edition?: string
  platform: string
  purchaseDate: string
  purchasePrice: number
  shippingCost: number
  fees: number
  totalCost: number
  salePrice?: number
  saleDate?: string
  saleFees?: number
  shippingCostSale?: number
  profit?: number
  roi?: number
  condition: string
  region: string
  status: string
  notes?: string
  createdAt: string
  updatedAt: string
}

export interface ProductStats {
  count: number
  totalInvested: number
  totalSales: number
  netProfit: number
  avgROI: number
  completedCount: number
  pendingCount: number
}

export function computeProductStats(products: Product[]): ProductStats {
  const completed = products.filter(p => p.status === "COMPLETED")
  const pending = products.filter(p => p.status === "PENDING")

  const totalInvested = products.reduce((sum, p) => sum + p.totalCost, 0)
  const totalSales = completed.reduce((sum, p) => sum + (p.salePrice || 0), 0)
  const netProfit = completed.reduce((sum, p) => sum + (p.profit || 0), 0)

  const rois = completed
    .filter(p => p.roi !== undefined && p.totalCost > 0)
    .map(p => p.roi!)
  const avgROI = rois.length > 0 ? rois.reduce((a, b) => a + b, 0) / rois.length : 0

  return {
    count: products.length,
    totalInvested,
    totalSales,
    netProfit,
    avgROI,
    completedCount: completed.length,
    pendingCount: pending.length,
  }
}