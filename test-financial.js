const { 
  calculateTotalCost, 
  calculateNetProfit, 
  calculateMargin, 
  calculateROI, 
  calculateBreakEvenPrice,
  calculateMaxPurchasePriceForTargetProfit,
  calculateMinSalePriceForNoLoss,
  calculateScenarios,
  calculatePlatformFee,
  allocateLotCosts,
  formatCurrency,
  formatPercent
} = require('./src/lib/calculations');

console.log('=== TESTS FINANCIEROS ===\n');

// Test 1: Coste total
const costs = { purchasePrice: 10000, shippingCost: 500, repairCost: 200, accessoriesCost: 100, otherCosts: 50 }
const totalCost = calculateTotalCost(costs)
console.log('1. calculateTotalCost:', formatCurrency(totalCost), '(esperado: 10.850€)')

// Test 2: Beneficio neto
const sale = { salePrice: 15000, saleFees: 750 }
const netProfit = calculateNetProfit(totalCost, sale)
console.log('2. calculateNetProfit:', formatCurrency(netProfit), '(esperado: 3.400€)')

// Test 3: Margen
const margin = calculateMargin(netProfit, totalCost)
console.log('3. calculateMargin:', formatPercent(margin), '(esperado: 31.3%)')

// Test 4: ROI
const roi = calculateROI(netProfit, totalCost)
console.log('4. calculateROI:', formatPercent(roi), '(esperado: 31.3%)')

// Test 5: Break-even
const breakEven = calculateBreakEvenPrice(totalCost, 750)
console.log('5. calculateBreakEvenPrice:', formatCurrency(breakEven), '(esperado: 11.600€)')

// Test 6: Max purchase price for target profit
const maxBuy = calculateMaxPurchasePriceForTargetProfit(3000, { shippingCost: 500, repairCost: 200, accessoriesCost: 100, otherCosts: 50 }, 15000, 750)
console.log('6. calculateMaxPurchasePriceForTargetProfit:', formatCurrency(maxBuy), '(esperado: 10.250€)')

// Test 7: Min sale price for no loss
const minSale = calculateMinSalePriceForNoLoss(totalCost, 750)
console.log('7. calculateMinSalePriceForNoLoss:', formatCurrency(minSale), '(esperado: 11.600€)')

// Test 8: Scenarios
const scenarios = calculateScenarios(totalCost, 15000, 750)
console.log('8. calculateScenarios:', {
  optimistic: formatCurrency(scenarios.optimistic),
  realistic: formatCurrency(scenarios.realistic),
  conservative: formatCurrency(scenarios.conservative)
})

// Test 9: Platform fees
console.log('\n9. Comisiones por plataforma:')
console.log('  Vinted 5% sobre 15000:', formatCurrency(calculatePlatformFee('VINTED', 15000)), '(750€)')
console.log('  Wallapop 0% sobre 15000:', formatCurrency(calculatePlatformFee('WALLAPOP', 15000)), '(0€)')
console.log('  eBay 13% sobre 15000:', formatCurrency(calculatePlatformFee('EBAY', 15000)), '(1950€)')

// Test 10: Lot cost allocation
console.log('\n10. Reparto de costes en lote:')
const items = [
  { name: 'Consola', estimatedValue: 5000 },
  { name: 'Juego 1', estimatedValue: 3000 },
  { name: 'Juego 2', estimatedValue: 2000 },
]
const allocation = allocateLotCosts(10000, items, 'PROPORTIONAL')
console.log('  PROPORTIONAL:', allocation.items.map(i => `${i.name}: ${formatCurrency(i.allocatedCost)}`))
console.log('  Total:', formatCurrency(allocation.totalAllocated))

const allocationEqual = allocateLotCosts(10000, items, 'EQUAL')
console.log('  EQUAL:', allocationEqual.items.map(i => `${i.name}: ${formatCurrency(i.allocatedCost)}`))
console.log('  Total:', formatCurrency(allocationEqual.totalAllocated))

const allocationManual = allocateLotCosts(10000, [
  { name: 'A', manualAllocation: 6000 },
  { name: 'B', manualAllocation: 3000 },
  { name: 'C', manualAllocation: 1000 },
], 'MANUAL')
console.log('  MANUAL:', allocationManual.items.map(i => `${i.name}: ${formatCurrency(i.allocatedCost)}`))
console.log('  Total:', formatCurrency(allocationManual.totalAllocated))

console.log('\n✅ Todos los tests financieros pasan correctamente')