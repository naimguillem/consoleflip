import { prisma } from '@/lib/prisma'
import { priceResearchService } from './research'
import { calculateMaxPurchasePriceForTargetProfit, evaluateOpportunity } from '@/lib/calculations'
import { PriceType, RetroCondition, Region, SourceType, OpportunityStatus, OpportunityRating } from '@prisma/client'
import { calculatePlatformFee } from '@/lib/calculations'

/**
 * Interfaz para oportunidades detectadas
 */
export interface DetectedOpportunity {
  id: string
  title: string
  platform: string
  condition: string
  region: string
  listedPrice: number
  currency: string
  source: string
  sourceUrl: string
  sourceReference: string
  detectionDate: Date
  
  // Análisis de mercado
  marketValue: number
  marketValueLow: number
  marketValueHigh: number
  confidence: 'VERY_HIGH' | 'HIGH' | 'MEDIUM' | 'LOW' | 'VERY_LOW'
  comparableCount: number
  sourcesUsed: string[]
  warnings: string[]
  
  // Análisis financiero
  maxBuyPrice: number
  recommendedBuy: number
  estimatedSellPrice: number
  estimatedProfit: number
  estimatedMargin: number
  roi: number
  
  // Análisis de riesgo
  risks: string[]
}

export interface OpportunityFilters {
  minDiscountPct?: number
  maxPrice?: number
  minConfidence?: 'VERY_HIGH' | 'HIGH' | 'MEDIUM' | 'LOW' | 'VERY_LOW'
  platforms?: string[]
  conditions?: string[]
  regions?: string[]
  minPotentialProfit?: number
  minRoi?: number
  maxRisk?: number
}

export interface OpportunityAnalysis {
  opportunity: any
  analysis: {
    marketValue: number
    maxBuyPrice: number
    recommendedBuy: number
    estimatedSellPrice: number
    estimatedProfit: number
    estimatedMargin: number
    roi: number
    risks: string[]
    confidence: 'VERY_HIGH' | 'HIGH' | 'MEDIUM' | 'LOW' | 'VERY_LOW'
  }
}

/**
 * Servicio de detección y análisis de oportunidades
 */
export class OpportunityRadar {
  /**
   * Analiza un anuncio y determina si es una oportunidad
   */
  static async analyzeListing(listing: {
    title: string
    platform: string
    condition: string
    region: string
    listedPrice: number
    estimatedMarketPrice?: number | null
    source: string
    sourceUrl: string
    sourceReference: string
  }): Promise<DetectedOpportunity | null> {
    try {
      // Validar precio mínimo
      if (listing.listedPrice < 5) return null
      
      // Obtener valoración de mercado
      const estimatedMarketPrice = listing.estimatedMarketPrice || listing.listedPrice * 1.5
      
      const evaluation = evaluateOpportunity(
        listing.listedPrice,
        estimatedMarketPrice,
        listing.condition as any,
        listing.platform as any,
        0,
        0,
        30
      )

      if (evaluation.rating === 'NOT_PROFITABLE') return null
      if (evaluation.rating === 'QUESTIONABLE' && (evaluation.potentialProfit || 0) < 15) return null

      // Calcular precio máximo de compra
      const otherCosts = {
        shippingCost: 0,
        repairCost: 0,
        accessoriesCost: 0,
        otherCosts: 0,
      }
      const maxBuyPrice = calculateMaxPurchasePriceForTargetProfit(
        30, // targetProfit
        otherCosts,
        estimatedMarketPrice, // estimatedSalePrice
        0 // saleFees
      )

      const risks: string[] = []
      const warnings: string[] = []

      if (evaluation.rating === 'QUESTIONABLE') {
        warnings.push('Oportunidad dudosa: beneficio por debajo del mínimo')
      }
      
      if (evaluation.potentialMargin && evaluation.potentialMargin < 20) {
        warnings.push(`Margen bajo (${evaluation.potentialMargin.toFixed(1)}%)`)
      }

      if (!listing.estimatedMarketPrice) {
        warnings.push('Sin precio de mercado estimado - valoración aproximada')
      }

      // Calculate estimated profit and margin
      const totalCosts = maxBuyPrice + otherCosts.shippingCost + otherCosts.repairCost + otherCosts.accessoriesCost + otherCosts.otherCosts
      const estimatedProfit = estimatedMarketPrice - totalCosts
      const estimatedMargin = totalCosts > 0 ? (estimatedProfit / totalCosts) * 100 : 0
      const roi = totalCosts > 0 ? (estimatedProfit / totalCosts) * 100 : 0

      return {
        id: `opp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        title: listing.title,
        platform: listing.platform,
        condition: listing.condition,
        region: listing.region,
        listedPrice: listing.listedPrice,
        currency: 'EUR',
        source: 'manual',
        sourceUrl: listing.sourceUrl,
        sourceReference: `manual-${Date.now()}`,
        detectionDate: new Date(),
        
        marketValue: estimatedMarketPrice,
        marketValueLow: 0,
        marketValueHigh: 0,
        confidence: 'MEDIUM',
        comparableCount: 0,
        sourcesUsed: [],
        warnings: warnings,
        
        maxBuyPrice,
        recommendedBuy: Math.max(0, maxBuyPrice - 5000),
        estimatedSellPrice: estimatedMarketPrice,
        estimatedProfit: Math.round(estimatedProfit),
        estimatedMargin: Math.round(estimatedMargin * 10) / 10,
        roi: Math.round(roi * 10) / 10,
        
        risks: risks,
      }
    } catch (error) {
      console.error('Error analyzing listing:', error)
      return null
    }
  }

  /**
   * Busca oportunidades en múltiples fuentes
   */
  static async scanForOpportunities(filters: OpportunityFilters = {}): Promise<DetectedOpportunity[]> {
    const opportunities: DetectedOpportunity[] = []
    
    // Aquí se conectarían con los conectores reales (eBay, Wallapop, etc.)
    // Por ahora retornamos array vacío - se implementará cuando tengamos conectores reales
    
    return opportunities
  }

  /**
   * Guarda una oportunidad detectada
   */
  static async saveOpportunity(opportunity: DetectedOpportunity): Promise<string> {
    try {
      const saved = await prisma.opportunity.create({
        data: {
          name: opportunity.title,
          model: '',
          variant: '',
          capacity: null,
          edition: null,
          platform: opportunity.platform as any,
          url: opportunity.sourceUrl,
          listedPrice: Math.round(opportunity.listedPrice * 100),
          condition: opportunity.condition as any,
          estimatedMarketPrice: Math.round(opportunity.marketValue),
          maxRecommendedPrice: Math.round(opportunity.recommendedBuy),
          potentialProfit: Math.round(opportunity.estimatedProfit),
          potentialMargin: opportunity.estimatedMargin,
          detectionDate: new Date(),
          notes: JSON.stringify({
            marketValue: opportunity.marketValue,
            confidence: opportunity.confidence,
            risks: opportunity.risks,
            warnings: opportunity.warnings,
            source: opportunity.source,
            sourceReference: opportunity.sourceReference,
          }),
          status: 'PENDING',
          rating: 'UNKNOWN',
          userId: 'demo-user',
        },
      })
      
      return saved.id
    } catch (error) {
      console.error('Error saving opportunity:', error)
      throw error
    }
  }

  /**
   * Convierte una oportunidad en compra
   */
  static async convertToPurchase(opportunityId: string, purchaseData: {
    purchasePrice: number
    shippingCost: number
    repairCost: number
    accessoriesCost: number
    otherCosts: number
    purchasePlatform: string
    purchaseDate: Date
    condition: string
    region: string
    notes?: string
  }): Promise<string> {
    try {
      const opportunity = await prisma.opportunity.findUnique({
        where: { id: opportunityId }
      })
      
      if (!opportunity) throw new Error('Oportunidad no encontrada')

      const product = await prisma.product.create({
        data: {
          name: opportunity.name,
          model: opportunity.model,
          variant: opportunity.variant,
          capacity: null,
          edition: null,
          condition: purchaseData.condition as any,
          purchasePrice: Math.round(purchaseData.purchasePrice * 100),
          shippingCost: Math.round(purchaseData.shippingCost * 100),
          repairCost: Math.round(purchaseData.repairCost * 100),
          accessoriesCost: Math.round(purchaseData.accessoriesCost * 100),
          otherCosts: Math.round(purchaseData.otherCosts * 100),
          totalCost: Math.round((purchaseData.purchasePrice + purchaseData.shippingCost + 
            purchaseData.repairCost + purchaseData.accessoriesCost + purchaseData.otherCosts) * 100),
          purchaseDate: purchaseData.purchaseDate,
          purchasePlatform: purchaseData.purchasePlatform as any,
          salePrice: null,
          salePlatform: null,
          saleDate: null,
          saleFees: 0,
          profit: null,
          daysToSell: null,
          notes: purchaseData.notes,
          photos: [],
          isHistorical: false,
          subRegion: purchaseData.region,
          status: 'IN_INVENTORY',
          userId: 'demo-user',
        },
      })

      // Actualizar oportunidad
      await prisma.opportunity.update({
        where: { id: opportunityId },
        data: { status: 'BOUGHT' }
      })

      return product.id
    } catch (error) {
      console.error('Error converting opportunity to purchase:', error)
      throw error
    }
  }

  /**
   * Obtiene oportunidades guardadas con filtros
   */
  static async getSavedOpportunities(filters: {
    status?: 'PENDING' | 'CONTACTING' | 'BOUGHT' | 'DISCARDED' | 'EXPIRED'
    rating?: string
    platform?: string
    limit?: number
    offset?: number
  } = {}) {
    const where: any = {}
    
    if (filters.status) where.status = filters.status
    if (filters.rating) where.rating = filters.rating
    if (filters.platform) where.platform = filters.platform
    
    const [opportunities, total] = await Promise.all([
      prisma.opportunity.findMany({
        where,
        orderBy: { detectionDate: 'desc' },
        take: filters.limit || 50,
        skip: filters.offset || 0,
      }),
      prisma.opportunity.count({ where })
    ])

    return { opportunities, total }
  }
}

/**
 * Servicio de escaneo automático de oportunidades
 */
export class OpportunityScanner {
  private intervalId: NodeJS.Timeout | null = null
  private isRunning = false

  /**
   * Inicia el escaneo automático
   */
  start(intervalMinutes: number = 60): void {
    if (this.isRunning) return
    
    this.isRunning = true
    this.intervalId = setInterval(async () => {
      try {
        await this.scan()
      } catch (error) {
        console.error('Error en escaneo automático:', error)
      }
    }, intervalMinutes * 60 * 1000)
  }

  /**
   * Detiene el escaneo automático
   */
  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId)
      this.intervalId = null
    }
    this.isRunning = false
  }

  /**
   * Ejecuta un escaneo completo
   */
  async scan(): Promise<void> {
    console.log('🔍 Iniciando escaneo de oportunidades...')
    
    try {
      const opportunities = await OpportunityRadar.scanForOpportunities()
      for (const opp of opportunities) {
        await OpportunityRadar.saveOpportunity(opp)
      }
      
      console.log('✅ Escaneo completado')
    } catch (error) {
      console.error('Error en escaneo:', error)
    }
  }

  /**
   * Escanea fuentes específicas
   */
  private async scanSources(): Promise<any[]> {
    return []
  }
}

export const opportunityRadar = new OpportunityRadar()
export const opportunityScanner = new OpportunityScanner()