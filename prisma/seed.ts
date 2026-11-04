import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // 1. Seed Default Admin
  const adminPasswordHash = await bcrypt.hash('AdminPassword123!', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@gajahberlian.com' },
    update: {},
    create: {
      email: 'admin@gajahberlian.com',
      passwordHash: adminPasswordHash,
      name: 'Administrator Gajah Berlian',
      phone: '081234567890',
      role: Role.ADMIN,
    },
  });
  console.log(`👤 Admin user seeded: ${admin.email} (ID: ${admin.id})`);

  // 2. Seed Demo Customer
  const customerPasswordHash = await bcrypt.hash('Password123!', 10);
  const customer = await prisma.user.upsert({
    where: { email: 'customer@demo.com' },
    update: {},
    create: {
      email: 'customer@demo.com',
      passwordHash: customerPasswordHash,
      name: 'Customer Demo',
      phone: '081298765432',
      role: Role.CUSTOMER,
    },
  });
  console.log(`👤 Customer user seeded: ${customer.email} (ID: ${customer.id})`);

  // 3. Seed Primary Venue
  const venue = await prisma.venue.upsert({
    where: { slug: 'gajah-berlian-sport-hall' },
    update: {},
    create: {
      name: 'Gajah Berlian Sport Hall',
      slug: 'gajah-berlian-sport-hall',
      description: 'Fasilitas lapangan badminton indoor standar internasional dengan vinyl mat berkualitas tinggi dan pencahayaan optimal.',
      address: 'Jl. Raya Sport No. 88, Jakarta',
      latitude: -6.2088,
      longitude: 106.8456,
      openingHour: 8,
      closingHour: 22,
      isActive: true,
    },
  });
  console.log(`🏢 Venue seeded: ${venue.name} (ID: ${venue.id})`);

  // 4. Seed Courts
  const court1 = await prisma.court.upsert({
    where: {
      venueId_courtNumber: {
        venueId: venue.id,
        courtNumber: 1,
      },
    },
    update: {},
    create: {
      venueId: venue.id,
      name: 'Lapangan 1',
      courtNumber: 1,
      surfaceType: 'Vinyl Badminton Mat (BWF Standard)',
      baseHourlyRate: 40000,
      isActive: true,
    },
  });
  console.log(`🏸 Court 1 seeded: ${court1.name} (Rate: Rp${court1.baseHourlyRate}/hr)`);

  const court2 = await prisma.court.upsert({
    where: {
      venueId_courtNumber: {
        venueId: venue.id,
        courtNumber: 2,
      },
    },
    update: {},
    create: {
      venueId: venue.id,
      name: 'Lapangan 2',
      courtNumber: 2,
      surfaceType: 'Vinyl Badminton Mat (BWF Standard)',
      baseHourlyRate: 40000,
      isActive: true,
    },
  });
  console.log(`🏸 Court 2 seeded: ${court2.name} (Rate: Rp${court2.baseHourlyRate}/hr)`);

  console.log('✅ Database seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
