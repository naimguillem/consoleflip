const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function audit() {
  const user = await prisma.user.findUnique({ where: { email: 'demo@consoleflip.com' } });
  console.log('User:', user?.id);
  
  const products = await prisma.product.findMany({ 
    where: { userId: user.id },
    select: { id: true, name: true, status: true, isHistorical: true, purchasePrice: true, salePrice: true, profit: true, saleFees: true, shippingCost: true, repairCost: true, accessoriesCost: true, otherCosts: true, totalCost: true, purchaseDate: true, purchasePlatform: true }
  });
  
  console.log('\n=== TOTAL PRODUCTS:', products.length);
  
  const byStatus = {};
  products.forEach(p => {
    byStatus[p.status] = (byStatus[p.status] || 0) + 1;
  });
  console.log('\n=== BY STATUS ===');
  console.log(byStatus);
  
  // Analyze HISTORICAL_PURCHASE
  const historicalPurchases = products.filter(p => p.status === 'HISTORICAL_PURCHASE');
  console.log('\n=== HISTORICAL_PURCHASE (' + historicalPurchases.length + ') ===');
  const hpPurchasePrice = historicalPurchases.reduce((sum, p) => sum + (p.purchasePrice || 0), 0);
  const hpTotalCost = historicalPurchases.reduce((sum, p) => sum + (p.totalCost || 0), 0);
  console.log('purchasePrice sum:', hpPurchasePrice, '= €' + (hpPurchasePrice/100).toFixed(2));
  console.log('totalCost sum:', hpTotalCost, '= €' + (hpTotalCost/100).toFixed(2));
  
  // Analyze HISTORICAL_SALE
  const historicalSales = products.filter(p => p.status === 'HISTORICAL_SALE');
  console.log('\n=== HISTORICAL_SALE (' + historicalSales.length + ') ===');
  const hsPurchasePrice = historicalSales.reduce((sum, p) => sum + (p.purchasePrice || 0), 0);
  const hsSalePrice = historicalSales.reduce((sum, p) => sum + (p.salePrice || 0), 0);
  const hsTotalCost = historicalSales.reduce((sum, p) => sum + (p.totalCost || 0), 0);
  const hsSaleFees = historicalSales.reduce((sum, p) => sum + (p.saleFees || 0), 0);
  console.log('purchasePrice sum (actually sale price):', hsPurchasePrice, '= €' + (hsPurchasePrice/100).toFixed(2));
  console.log('salePrice sum:', hsSalePrice, '= €' + (hsSalePrice/100).toFixed(2));
  console.log('totalCost sum:', hsTotalCost, '= €' + (hsTotalCost/100).toFixed(2));
  console.log('saleFees sum:', hsSaleFees, '= €' + (hsSaleFees/100).toFixed(2));
  
  // Check a few HISTORICAL_SALE items
  console.log('\n=== SAMPLE HISTORICAL_SALE ===');
  historicalSales.slice(0, 5).forEach(p => {
    console.log(`  ${p.name}: purchasePrice=${p.purchasePrice/100}, salePrice=${p.salePrice/100}, totalCost=${p.totalCost/100}, status=${p.status}`);
  });
  
  await prisma.$disconnect();
}
audit();