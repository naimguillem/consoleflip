import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding database...')

  // Create demo user only if it doesn't exist - NO demo data
  const user = await prisma.user.upsert({
    where: { email: 'demo@consoleflip.com' },
    update: {},
    create: {
      email: 'demo@consoleflip.com',
      name: 'Usuario Demo',
      passwordHash: '$2a$10$demo.hash.for.testing.purposes.only',
    },
  })

  console.log('✅ User created:', user.email)
  console.log('🎉 Seeding completed! (Solo usuario demo, sin datos de prueba)')
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })