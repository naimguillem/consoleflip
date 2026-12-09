const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function audit() {
  const user = await prisma.user.findUnique({ where: { email: 'demo@consoleflip.com' } });
  console.log('User:', user?.id);
  
  const products = await prisma.product.findMany({ 
    where: { userId: user.id },
    select: { id: true, name: true, status: true, isHistorical: true, purchasePrice: true, salePrice: true, profit: true, saleFees: true, shippingCost: true, repairCost: true, accessoriesCost: true, otherCosts: true, totalCost: true }
  });
  
  console.log('\n=== TOTAL PRODUCTS:', products.length);
  
  const byStatus = {};
  products.forEach(p => {
    byStatus[p.status] = (byStatus[p.status] || 0) + 1;
  });
  console.log('\n=== BY STATUS ===');
  console.log(byStatus);
  
  // Sums in cents
  const totalPurchasePrice = products.reduce((sum, p) => sum + (p.purchasePrice || 0), 0);
  const totalSalePrice = products.reduce((sum, p) => sum + (p.salePrice || 0), 0);
  const totalProfit = products.reduce((sum, p) => sum + (p.profit || 0), 0);
  const totalSaleFees = products.reduce((sum, p) => sum + (p.saleFees || 0), 0);
  const totalShipping = products.reduce((sum, p) => sum + (p.shippingCost || 0), 0);
  const totalRepair = products.reduce((sum, p) => sum + (p.repairCost || 0), 0);
  const totalAccessories = products.reduce((sum, p) => sum + (p.accessoriesCost || 0), 0);
  const totalOther = products.reduce((sum, p) => sum + (p.otherCosts || 0), 0);
  const totalCost = products.reduce((sum, p) => sum + (p.totalCost || 0), 0);
  
  console.log('\n=== SUMS (in cents) ===');
  console.log('totalPurchasePrice:', totalPurchasePrice, '= €' + (totalPurchasePrice/100).toFixed(2));
  console.log('totalSalePrice:', totalSalePrice, '= €' + (totalSalePrice/100).toFixed(2));
  console.log('totalProfit:', totalProfit, '= €' + (totalProfit/100).toFixed(2));
  console.log('totalSaleFees:', totalSaleFees, '= €' + (totalSaleFees/100).toFixed(2));
  console.log('totalShipping:', totalShipping, '= €' + (totalShipping/100).toFixed(2));
  console.log('totalRepair:', totalRepair, '= €' + (totalRepair/100).toFixed(2));
  console.log('totalAccessories:', totalAccessories, '= €' + (totalAccessories/100).toFixed(2));
  console.log('totalOther:', totalOther, '= €' + (totalOther/100).toFixed(2));
  console.log('totalCost:', totalCost, '= €' + (totalCost/100).toFixed(2));
  
  // Historical vs current
  const historical = products.filter(p => p.status === 'HISTORICAL_PURCHASE' || p.status === 'HISTORICAL_SALE');
  const currentStock = products.filter(p => p.status === 'IN_INVENTORY' || p.status === 'LISTED');
  const sold = products.filter(p => p.status === 'SOLD' || p.status === 'HISTORICAL_SALE');
  const listed = products.filter(p => p.status === 'LISTED');
  const inInventory = products.filter(p => p.status === 'IN_INVENTORY');
  
  console.log('\n=== COUNTS ===');
  console.log('Historical (PURCHASE+SALE):', historical.length);
  console.log('Current Stock (IN_INVENTORY+LISTED):', currentStock.length);
  console.log('  IN_INVENTORY:', inInventory.length);
  console.log('  LISTED:', listed.length);
  console.log('Sold (SOLD+HISTORICAL_SALE):', sold.length);
  
  // Sums for historical
  const histPurchasePrice = historical.reduce((sum, p) => sum + (p.purchasePrice || 0), 0);
  const histSalePrice = historical.reduce((sum, p) => sum + (p.salePrice || 0), 0);
  const histProfit = historical.reduce((sum, p) => sum + (p.profit || 0), 0);
  const histTotalCost = historical.reduce((sum, p) => sum + (p.totalCost || 0), 0);
  
  console.log('\n=== HISTORICAL SUMS (cents) ===');
  console.log('Purchase:', histPurchasePrice, '= €' + (histPurchasePrice/100).toFixed(2));
  console.log('Sales:', histSalePrice, '= €' + (histSalePrice/100).toFixed(2));
  console.log('Profit:', histProfit, '= €' + (histProfit/100).toFixed(2));
  console.log('TotalCost:', histTotalCost, '= €' + (histTotalCost/100).toFixed(2));
  
  // Operations
  const operations = await prisma.operation.findMany({ where: { userId: 'cmxf8vqhq0000tc4tmnbwbxwn' } });
  console.log('\n=== OPERATIONS ===');
  console.log('Total:', operations.length);
  const opByType = {};
  operations.forEach(o => { opByType[o.type] = (opByType[o.type] || 0) + 1; });
  console.log(opByType);
  const opByStatus = {};
  operations.forEach(o => { opByStatus[o.status] = (opByStatus[o.status] || 0) + 1; });
  console.log(opByStatus);
  
  await prisma.$disconnect();
}
audit();