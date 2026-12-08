import { z } from 'zod'

// Esquemas de validación para formularios

export const purchaseCostsSchema = z.object({
  purchasePrice: z.number().min(0, 'El precio de compra debe ser positivo'),
  shippingCost: z.number().min(0).default(0),
  repairCost: z.number().min(0).default(0),
  accessoriesCost: z.number().min(0).default(0),
  otherCosts: z.number().min(0).default(0),
})

export const calculatorSchema = z.object({
  name: z.string().min(1, 'Nombre del producto requerido'),
  model: z.string().min(1, 'Modelo requerido'),
  variant: z.string().optional(),
  capacity: z.string().optional(),
  edition: z.string().optional(),
  condition: z.enum(['NEW', 'LIKE_NEW', 'GOOD', 'FAIR', 'POOR', 'FOR_PARTS']),
  purchasePrice: z.number().min(0.01, 'Precio de compra requerido'),
  shippingCost: z.number().min(0).default(0),
  repairCost: z.number().min(0).default(0),
  accessoriesCost: z.number().min(0).default(0),
  otherCosts: z.number().min(0).default(0),
  saleFees: z.number().min(0).default(0),
  estimatedSalePrice: z.number().min(0.01, 'Precio de reventa estimado requerido'),
  targetProfit: z.number().min(0).default(30),
})

export const opportunitySchema = z.object({
  name: z.string().min(1, 'Nombre requerido'),
  model: z.string().min(1, 'Modelo requerido'),
  variant: z.string().optional(),
  capacity: z.string().optional(),
  edition: z.string().optional(),
  platform: z.enum(['VINTED', 'WALLAPOP', 'EBAY', 'FACEBOOK_MARKETPLACE', 'CASH_CONVERTERS', 'GAME', 'CEC', 'OTHER']),
  url: z.string().url('URL inválida').or(z.literal('')),
  listedPrice: z.number().min(0.01, 'Precio anunciado requerido'),
  condition: z.enum(['NEW', 'LIKE_NEW', 'GOOD', 'FAIR', 'POOR', 'FOR_PARTS']),
  estimatedMarketPrice: z.number().min(0).optional().nullable(),
  maxRecommendedPrice: z.number().min(0).optional().nullable(),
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
  listedPrice: z.number().min(0.01, 'Precio anunciado requerido'),
  soldPrice: z.number().min(0).optional().nullable(),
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
  purchasePrice: z.number().min(0.01, 'Precio de compra requerido'),
  shippingCost: z.number().min(0).default(0),
  repairCost: z.number().min(0).default(0),
  accessoriesCost: z.number().min(0).default(0),
  otherCosts: z.number().min(0).default(0),
  purchasePlatform: z.enum(['VINTED', 'WALLAPOP', 'EBAY', 'FACEBOOK_MARKETPLACE', 'CASH_CONVERTERS', 'GAME', 'CEC', 'OTHER']),
  purchaseUrl: z.string().url('URL inválida').or(z.literal('')).optional(),
  purchaseDate: z.union([z.string(), z.date()]).optional().transform((val) => val ? new Date(val) : undefined),
  status: z.enum(['IN_INVENTORY', 'LISTED', 'SOLD', 'RETURNED', 'LOST', 'CANCELLED']).default('IN_INVENTORY'),
  salePrice: z.number().min(0).optional().nullable(),
  salePlatform: z.enum(['VINTED', 'WALLAPOP', 'EBAY', 'FACEBOOK_MARKETPLACE', 'CASH_CONVERTERS', 'GAME', 'CEC', 'OTHER']).optional().nullable(),
  saleDate: z.union([z.string(), z.date()]).optional().nullable().transform((val) => val ? new Date(val) : undefined),
  saleFees: z.number().min(0).default(0),
  notes: z.string().optional(),
  photos: z.array(z.string()).default([]),
  lotId: z.string().optional().nullable(),
  isHistorical: z.boolean().default(false),
})

export const lotSchema = z.object({
  name: z.string().min(1, 'Nombre del lote requerido'),
  purchasePrice: z.number().min(0.01, 'Precio del lote requerido'),
  purchasePlatform: z.enum(['VINTED', 'WALLAPOP', 'EBAY', 'FACEBOOK_MARKETPLACE', 'CASH_CONVERTERS', 'GAME', 'CEC', 'OTHER']),
  purchaseUrl: z.string().url('URL inválida').or(z.literal('')).optional(),
  purchaseDate: z.union([z.string(), z.date()]).optional().transform((val) => val ? new Date(val) : undefined),
  notes: z.string().optional(),
})

export type PurchaseCostsInput = z.infer<typeof purchaseCostsSchema>
export type CalculatorInput = z.infer<typeof calculatorSchema>
export type OpportunityInput = z.infer<typeof opportunitySchema>
export type MarketPriceInput = z.infer<typeof marketPriceSchema>
export type ProductInput = z.infer<typeof productSchema>
export type LotInput = z.infer<typeof lotSchema>