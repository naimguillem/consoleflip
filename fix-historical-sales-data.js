const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function fixHistoricalSalesData() {
  const user = await prisma.user.findUnique({ where: { email: 'demo@consoleflip.com' } });
  console.log('User:', user?.id);
  
  // Get all HISTORICAL_SALE products
  const historicalSales = await prisma.product.findMany({ 
    where: { userId: user.id, status: 'HISTORICAL_SALE' },
    select: { id: true, name: true, purchasePrice: true, salePrice: true, totalCost: true, saleFees: true }
  });
  
  console.log(`Found ${historicalSales.length} HISTORICAL_SALE products to fix`);
  
  let updated = 0;
  for (const product of historicalSales) {
    // For historical sales:
    // - purchasePrice currently contains the sale price (should be 0 or null)
    // - salePrice is 0 (should be the actual sale price)
    // - totalCost incorrectly equals the sale price (should be 0 or just fees)
    
    const salePrice = product.purchasePrice; // This is actually the sale price
    const totalCost = 0; // Historical sales don't have "cost" in the investment sense
    
    await prisma.product.update({
      where: { id: product.id },
      data: {
        purchasePrice: 0, // No purchase price known for historical sales
        salePrice: salePrice, // Move the amount to salePrice
        totalCost: 0, // No cost basis for historical sales
        profit: 0, // Profit unknown without purchase cost
      },
    });
    updated++;
  }
  
  console.log(`Updated ${updated} historical sales products`);
  
  // Verify
  const verify = await prisma.product.findMany({ 
    where: { status: 'HISTORICAL_SALE' },
    select: { id: true, name: true, purchasePrice: true, salePrice: true, totalCost: true }
  });
  
  console.log('\nVerification (first 5):');
  verify.slice(0, 5).forEach(p => {
    console.log(`  ${p.name}: purchasePrice=${p.purchasePrice/100}, salePrice=${p.salePrice/100}, totalCost=${p.totalCost/100}`);
  });
  
  await prisma.$disconnect();
}

fixHistoricalSalesData().catch(console.error);