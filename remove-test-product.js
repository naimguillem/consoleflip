const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function removeTestProduct() {
  const user = await prisma.user.findUnique({ where: { email: 'demo@consoleflip.com' } });
  console.log('User:', user?.id);
  
  // Find the test product
  const testProduct = await prisma.product.findFirst({
    where: { 
      userId: user.id,
      name: 'Test Product'
    }
  });
  
  if (testProduct) {
    console.log('Found test product:', testProduct.id, testProduct.name);
    
    // Delete it
    await prisma.product.delete({
      where: { id: testProduct.id }
    });
    console.log('✅ Test product deleted');
  } else {
    console.log('No test product found');
  }
  
  await prisma.$disconnect();
}

removeTestProduct().catch(console.error);