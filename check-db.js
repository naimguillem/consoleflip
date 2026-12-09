const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
  const user = await prisma.user.findUnique({ where: { email: 'demo@consoleflip.com' } });
  console.log('User:', user?.id);
  
  const products = await prisma.product.findMany({ where: { userId: user.id } });
  console.log('Products:', products.length);
  
  const lots = await prisma.lot.findMany({ where: { userId: user.id } });
  console.log('Lots:', lots.length);
  
  const opportunities = await prisma.opportunity.findMany({ where: { userId: user.id } });
  console.log('Opportunities:', opportunities.length);
  
  const imports = await prisma.csvImport.findMany({ where: { userId: user.id } });
  console.log('CSV Imports:', imports.length);
  
  await prisma.$disconnect();
}
check();