const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
  const user = await prisma.user.findUnique({ where: { email: 'demo@consoleflip.com' } });
  console.log('User:', user?.id);
  
  // Check for any products with lotDetection
  const withLotDetection = await prisma.product.findMany({ 
    where: { userId: user.id, lotDetection: { not: null } }
  });
  console.log('Products with lotDetection:', withLotDetection.length);
  
  // Check for HISTORICAL_PURCHASE / HISTORICAL_SALE
  const historical = await prisma.product.findMany({ 
    where: { userId: user.id, status: { in: ['HISTORICAL_PURCHASE', 'HISTORICAL_SALE'] } }
  });
  console.log('Historical products:', historical.length);
  
  // All products
  const all = await prisma.product.findMany({ where: { userId: user.id } });
  console.log('All products:', all.length);
  all.forEach(p => console.log(`  ${p.id}: ${p.name} | status: ${p.status} | isHistorical: ${p.isHistorical}`));
  
  await prisma.$disconnect();
}
check();