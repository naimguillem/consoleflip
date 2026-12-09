const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.findUnique({ where: { email: 'demo@consoleflip.com' } });
  console.log('User:', user?.id);
  
  const products = await prisma.product.findMany({ 
    where: { userId: user.id },
    select: { id: true, name: true, status: true, isHistorical: true, purchasePrice: true, salePrice: true, profit: true, totalCost: true, saleFees: true }
  });
  
  const hp = products.filter(p => p.status === 'HISTORICAL_PURCHASE');
  const hs = products.filter(p => p.status === 'HISTORICAL_SALE' || p.status === 'SOLD');
  const cs = products.filter(p => p.status === 'IN_INVENTORY' || p.status === 'LISTED');
  const compSales = products.filter(p => p.status === 'SOLD');
  const hsCombined = products.filter(p => p.status === 'HISTORICAL_SALE' || p.status === 'SOLD');
  const lp = products.filter(p => p.status === 'LISTED');
  const iip = products.filter(p => p.status === 'IN_INVENTORY');
  
  const ti = hp.reduce((s, p) => s + p.totalCost, 0);
  const tp = compSales.reduce((s, p) => s + (p.profit || 0), 0);
  const ts = hsCombined.reduce((s, p) => s + (p.salePrice || 0), 0);
  const ps = compSales.length;
  const ap = ps > 0 ? tp / ps : 0;
  const ti2 = hp.reduce((s, p) => s + p.totalCost, 0);
  const prof = ti2 > 0 ? (tp / ti2) * 100 : 0;
  
  const iv = cs.reduce((s, p) => {
    if (p.status === 'LISTED' && p.salePrice) return s + p.salePrice;
    return s + p.totalCost;
  }, 0);
  const iis = cs.reduce((s, p) => s + p.totalCost, 0);
  const pf = lp.length;
  const pii = iip.length;
  const ps2 = compSales.length;
  const ap2 = ps > 0 ? tp / ps : 0;
  const prof2 = ti2 > 0 ? (tp / ti2) * 100 : 0;
  
  console.log('API Response would be:');
  console.log('historical.totalProfit:', tp);
  console.log('historical.totalInvested:', ti);
  console.log('historical.totalSales:', ts);
  console.log('historical.productsSold:', ps);
  console.log('historical.avgProfitPerOp:', ap2);
  console.log('historical.profitability:', prof2);
  console.log('currentStock.inventoryValue:', iv);
  console.log('currentStock.investedInStock:', iis);
  console.log('currentStock.productsForSale:', pf);
  console.log('currentStock.productsInInventory:', pii);
  console.log('currentStock.confirmedProfit:', 0);
  console.log('currentStock.estimatedProfit:', 0);
  console.log('currentStock.unknownProfitCount:', cs.filter(p => !p.costKnown).length);
  
  process.exit(0);
}

main();