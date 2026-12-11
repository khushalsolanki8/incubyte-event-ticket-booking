import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';
import '../src/config/env';

const prisma = new PrismaClient();

async function main() {
  const adminEmail = 'admin@eventpass.com';
  const adminPasswordHash = await bcrypt.hash('Admin@123', 10);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: 'EventPass Admin',
      email: adminEmail,
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    },
  });

  const sampleEvents = [
    {
      eventCode: 'EVT-TECH-2027',
      name: 'Incubyte Clean Code Summit',
      venue: 'Pune Convention Center',
      category: 'Technology',
      eventDate: new Date('2027-03-15T10:00:00.000Z'),
      ticketPrice: '499.00',
      availableSeats: 120,
    },
    {
      eventCode: 'EVT-MUSIC-2027',
      name: 'Indie Acoustic Night',
      venue: 'Mumbai Amphitheatre',
      category: 'Music',
      eventDate: new Date('2027-04-10T19:00:00.000Z'),
      ticketPrice: '799.00',
      availableSeats: 60,
    },
    {
      eventCode: 'EVT-COMEDY-2027',
      name: 'Weekend Standup Special',
      venue: 'Bangalore Comedy Club',
      category: 'Comedy',
      eventDate: new Date('2027-05-05T20:00:00.000Z'),
      ticketPrice: '399.00',
      availableSeats: 8,
    },
  ];

  for (const ev of sampleEvents) {
    await prisma.event.upsert({
      where: { eventCode: ev.eventCode },
      update: {},
      create: ev,
    });
  }

  console.log(`Seeded admin (${admin.email}) and ${sampleEvents.length} sample events.`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
