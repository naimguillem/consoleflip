const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
  const user = await prisma.user.findUnique({ where: { email: 'demo@consoleflip.com' } });
  console.log('User:', user?.id);
  
  // Products with full details
  const products = await prisma.product.findMany({ 
    where: { userId: user.id },
    orderBy: { purchaseDate: 'desc' }
  });
  console.log('\n--- PRODUCTS ---');
  console.log('Total:', products.length);
  products.forEach(p => {
    console.log(`  ${p.id}: ${p.name} | ${p.model} | status: ${p.status} | isHistorical: ${p.isHistorical} | lotDetection: ${p.lotDetection ? 'yes' : 'no'}`);
  });

  // Count by status
  const byStatus = {};
  products.forEach(p => {
    byStatus[p.status] = (byStatus[p.status] || 0) + 1;
  });
  console.log('\n--- BY STATUS ---');
  console.log(byStatus);

  // Lots
  const lots = await prisma.lot.findMany({ where: { userId: user.id }, include: { lotItems: true } });
  console.log('\n--- LOTS ---');
  console.log('Total:', lots.length);
  lots.forEach(l => console.log(`  ${l.id}: ${l.name} | items: ${l.lotItems.length} | allocated: ${l.totalCostAllocated}`));

  // CSV Imports
  const imports = await prisma.csvImport.findMany({ where: { userId: user.id }, include: { rows: true } });
  console.log('\n--- CSV IMPORTS ---');
  console.log('Total:', imports.length);
  imports.forEach(imp => {
    console.log(`  ${imp.id}: ${imp.fileName} | status: ${imp.status} | rows: ${imp.totalRows} | created: ${imp.createdRows} | errors: ${imp.errorRows}`);
    if (imp.rows.length > 0) {
      console.log('  Rows:');
      imp.rows.slice(0, 5).forEach(r => console.log(`    Row ${r.rowNumber}: ${r.status} | ${r.errorMessage || 'ok'}`));
    }
  });

  // CsvImportRows
  const rows = await prisma.csvImportRow.findMany({ where: { import: { userId: user.id } } });
  console.log('\n--- CSV IMPORT ROWS ---');
  console.log('Total:', rows.length);
  const byRowStatus = {};
  rows.forEach(r => { byRowStatus[r.status] = (byRowStatus[r.status] || 0) + 1; });
  console.log(byRowStatus);

  // Opportunities
  const opportunities = await prisma.opportunity.findMany({ where: { userId: user.id } });
  console.log('\n--- OPPORTUNITIES ---');
  console.log('Total:', opportunities.length);

  await prisma.$disconnect();
}
check();