import { z } from 'zod'

// Helper: euros string -> céntimos int
const eurosToCents = (val: string | number): number => {
  const num = typeof val === 'string' ? parseFloat(val) : val
  return Math.round(num * 100)
}

// Esquemas de validación para formularios (entrada en euros, almacenamiento en céntimos)

export const purchaseCostsSchema = z.object({
  purchasePrice: z.union([z.string(), z.number()]).transform(eurosToCents).refine(v => v >= 0, 'El precio de compra debe ser positivo'),
  shippingCost: z.union([z.string(), z.number()]).transform(eurosToCents).default(0),
  repairCost: z.union([z.string(), z.number()]).transform(eurosToCents).default(0),
  accessoriesCost: z.union([z.string(), z.number()]).transform(eurosToCents).default(0),
  otherCosts: z.union([z.string(), z.number()]).transform(eurosToCents).default(0),
})

export const calculatorSchema = z.object({
  name: z.string().min(1, 'Nombre del producto requerido'),
  model: z.string().min(1, 'Modelo requerido'),
  variant: z.string().optional(),
  capacity: z.string().optional(),
  edition: z.string().optional(),
  condition: z.enum(['NEW', 'LIKE_NEW', 'GOOD', 'FAIR', 'POOR', 'FOR_PARTS']),
  purchasePrice: z.union([z.string(), z.number()]).transform(eurosToCents).refine(v => v >= 1, 'Precio de compra requerido'),
  shippingCost: z.union([z.string(), z.number()]).transform(eurosToCents).default(0),
  repairCost: z.union([z.string(), z.number()]).transform(eurosToCents).default(0),
  accessoriesCost: z.union([z.string(), z.number()]).transform(eurosToCents).default(0),
  otherCosts: z.union([z.string(), z.number()]).transform(eurosToCents).default(0),
  saleFees: z.union([z.string(), z.number()]).transform(eurosToCents).default(0),
  estimatedSalePrice: z.union([z.string(), z.number()]).transform(eurosToCents).refine(v => v >= 1, 'Precio de reventa estimado requerido'),
  targetProfit: z.union([z.string(), z.number()]).transform(eurosToCents).default(3000),
})

export const opportunitySchema = z.object({
  name: z.string().min(1, 'Nombre requerido'),
  model: z.string().min(1, 'Modelo requerido'),
  variant: z.string().optional(),
  capacity: z.string().optional(),
  edition: z.string().optional(),
  platform: z.enum(['VINTED', 'WALLAPOP', 'EBAY', 'FACEBOOK_MARKETPLACE', 'CASH_CONVERTERS', 'GAME', 'CEC', 'OTHER']),
  url: z.string().url('URL inválida').or(z.literal('')),
  listedPrice: z.union([z.string(), z.number()]).transform(eurosToCents).refine(v => v >= 1, 'Precio anunciado requerido'),
  condition: z.enum(['NEW', 'LIKE_NEW', 'GOOD', 'FAIR', 'POOR', 'FOR_PARTS']),
  estimatedMarketPrice: z.union([z.string(), z.number()]).transform(eurosToCents).optional().nullable(),
  maxRecommendedPrice: z.union([z.string(), z.number()]).transform(eurosToCents).optional().nullable(),
  notes: z.string().optional(),
  status: z.enum(['PENDING', 'CONTACTING', 'BOUGHT', 'DISCARDED', 'EXPIRED']).default('PENDING'),
  rating: z.enum(['GOOD', 'QUESTIONABLE', 'NOT_PROFITABLE', 'UNKNOWN']).optional(),
  detectionDate: z.union([z.string(), z.date()]).optional().transform((val) => val ? new Date(val) : undefined),
})

export const marketPriceSchema = z.object({
  model: z.string().min(1, 'Modelo requerido'),
  variant: z.string().optional(),
  capacity: z.string().optional(),
  edition: z.string().optional(),
  condition: z.enum(['NEW', 'LIKE_NEW', 'GOOD', 'FAIR', 'POOR', 'FOR_PARTS']),
  platform: z.enum(['VINTED', 'WALLAPOP', 'EBAY', 'FACEBOOK_MARKETPLACE', 'CASH_CONVERTERS', 'GAME', 'CEC', 'OTHER']),
  listedPrice: z.union([z.string(), z.number()]).transform(eurosToCents).refine(v => v >= 1, 'Precio anunciado requerido'),
  soldPrice: z.union([z.string(), z.number()]).transform(eurosToCents).optional().nullable(),
  sourceUrl: z.string().url('URL inválida').or(z.literal('')).optional(),
  isSold: z.boolean().default(false),
  notes: z.string().optional(),
  date: z.union([z.string(), z.date()]).optional().transform((val) => val ? new Date(val) : undefined),
})

export const productSchema = z.object({
  name: z.string().min(1, 'Nombre requerido'),
  model: z.string().min(1, 'Modelo requerido'),
  variant: z.string().optional(),
  capacity: z.string().optional(),
  edition: z.string().optional(),
  condition: z.enum(['NEW', 'LIKE_NEW', 'GOOD', 'FAIR', 'POOR', 'FOR_PARTS']),
  purchasePrice: z.union([z.string(), z.number()]).transform(eurosToCents).refine(v => v >= 1, 'Precio de compra requerido'),
  shippingCost: z.union([z.string(), z.number()]).transform(eurosToCents).default(0),
  repairCost: z.union([z.string(), z.number()]).transform(eurosToCents).default(0),
  accessoriesCost: z.union([z.string(), z.number()]).transform(eurosToCents).default(0),
  otherCosts: z.union([z.string(), z.number()]).transform(eurosToCents).default(0),
  purchasePlatform: z.enum(['VINTED', 'WALLAPOP', 'EBAY', 'FACEBOOK_MARKETPLACE', 'CASH_CONVERTERS', 'GAME', 'CEC', 'OTHER']),
  purchaseUrl: z.string().url('URL inválida').or(z.literal('')).optional(),
  purchaseDate: z.union([z.string(), z.date()]).optional().transform((val) => val ? new Date(val) : undefined),
  status: z.enum(['IN_INVENTORY', 'LISTED', 'SOLD', 'RETURNED', 'LOST', 'HISTORICAL_PURCHASE', 'HISTORICAL_SALE', 'PENDING_RECONCILIATION']).default('IN_INVENTORY'),
  salePrice: z.union([z.string(), z.number()]).transform(eurosToCents).optional().nullable(),
  salePlatform: z.enum(['VINTED', 'WALLAPOP', 'EBAY', 'FACEBOOK_MARKETPLACE', 'CASH_CONVERTERS', 'GAME', 'CEC', 'OTHER']).optional().nullable(),
  saleDate: z.union([z.string(), z.date()]).optional().nullable().transform((val) => val ? new Date(val) : undefined),
  saleFees: z.union([z.string(), z.number()]).transform(eurosToCents).default(0),
  notes: z.string().optional(),
  photos: z.array(z.string()).default([]),
  lotId: z.string().optional().nullable(),
  isHistorical: z.boolean().default(false),
  // Nuevos campos para histórico vs stock
  costKnown: z.boolean().default(true),
  costEstimated: z.boolean().default(false),
  originalDescription: z.string().optional(),
  purchaseOperationId: z.string().optional().nullable(),
  // Metadatos de detección de lote
  lotDetection: z.object({
    confidence: z.number(),
    confidenceLevel: z.enum(['ALTA', 'MEDIA', 'BAJA', 'NINGUNA']),
    matchedRules: z.array(z.string()),
    suggested: z.boolean(),
    confirmed: z.boolean().optional(),
    rejected: z.boolean().optional(),
  }).optional(),
})

export const lotSchema = z.object({
  name: z.string().min(1, 'Nombre del lote requerido'),
  purchasePrice: z.union([z.string(), z.number()]).transform(eurosToCents).refine(v => v >= 1, 'Precio del lote requerido'),
  purchasePlatform: z.enum(['VINTED', 'WALLAPOP', 'EBAY', 'FACEBOOK_MARKETPLACE', 'CASH_CONVERTERS', 'GAME', 'CEC', 'OTHER']),
  purchaseUrl: z.string().url('URL inválida').or(z.literal('')).optional(),
  purchaseDate: z.union([z.string(), z.date()]).optional().transform((val) => val ? new Date(val) : undefined),
  notes: z.string().optional(),
  costAllocationMethod: z.enum(['MANUAL', 'PROPORTIONAL', 'EQUAL']).optional(),
})

export const lotItemSchema = z.object({
  productId: z.string().optional(),
  name: z.string().min(1, 'Nombre requerido'),
  model: z.string().optional(),
  variant: z.string().optional(),
  condition: z.enum(['NEW', 'LIKE_NEW', 'GOOD', 'FAIR', 'POOR', 'FOR_PARTS']).optional(),
  quantity: z.number().int().min(1).default(1),
  estimatedValue: z.union([z.string(), z.number()]).transform(eurosToCents).optional(),
  manualAllocation: z.union([z.string(), z.number()]).transform(eurosToCents).optional(),
})

export const operationSchema = z.object({
  type: z.enum(['PURCHASE', 'SALE']),
  platform: z.enum(['VINTED', 'WALLAPOP', 'EBAY', 'FACEBOOK_MARKETPLACE', 'CASH_CONVERTERS', 'GAME', 'CEC', 'OTHER']),
  platformUrl: z.string().url('URL inválida').or(z.literal('')).optional(),
  totalAmount: z.union([z.string(), z.number()]).transform(eurosToCents).refine(v => v >= 1, 'Importe total requerido'),
  totalFees: z.union([z.string(), z.number()]).transform(eurosToCents).default(0),
  shippingCost: z.union([z.string(), z.number()]).transform(eurosToCents).default(0),
  status: z.enum(['COMPLETED', 'PENDING', 'CANCELLED', 'RETURNED']).default('COMPLETED'),
  date: z.union([z.string(), z.date()]).optional().transform((val) => val ? new Date(val) : undefined),
  notes: z.string().optional(),
  items: z.array(z.object({
    productId: z.string().optional(),
    name: z.string().min(1, 'Nombre requerido'),
    model: z.string().optional(),
    variant: z.string().optional(),
    condition: z.enum(['NEW', 'LIKE_NEW', 'GOOD', 'FAIR', 'POOR', 'FOR_PARTS']).optional(),
    quantity: z.number().int().min(1).default(1),
    unitPrice: z.union([z.string(), z.number()]).transform(eurosToCents).refine(v => v >= 1, 'Precio unitario requerido'),
    allocatedCost: z.union([z.string(), z.number()]).transform(eurosToCents).optional(),
    notes: z.string().optional(),
  })).min(1, 'Al menos un item requerido'),
})

export const operationItemSchema = z.object({
  productId: z.string().optional(),
  name: z.string().min(1, 'Nombre requerido'),
  model: z.string().optional(),
  variant: z.string().optional(),
  condition: z.enum(['NEW', 'LIKE_NEW', 'GOOD', 'FAIR', 'POOR', 'FOR_PARTS']).optional(),
  quantity: z.number().int().min(1).default(1),
  unitPrice: z.union([z.string(), z.number()]).transform(eurosToCents).refine(v => v >= 1, 'Precio unitario requerido'),
  allocatedCost: z.union([z.string(), z.number()]).transform(eurosToCents).optional(),
  notes: z.string().optional(),
})

export type PurchaseCostsInput = z.infer<typeof purchaseCostsSchema>
export type CalculatorInput = z.infer<typeof calculatorSchema>
export type OpportunityInput = z.infer<typeof opportunitySchema>
export type MarketPriceInput = z.infer<typeof marketPriceSchema>
export type ProductInput = z.infer<typeof productSchema>
export type LotInput = z.infer<typeof lotSchema>
export type LotItemInput = z.infer<typeof lotItemSchema>
export type OperationInput = z.infer<typeof operationSchema>
export type OperationItemInput = z.infer<typeof operationItemSchema>