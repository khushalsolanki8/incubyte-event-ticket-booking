import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/config/prisma';

describe('Database Schema, Relationships & Constraints', () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('creates USER and ADMIN users and enforces unique email', async () => {
    const user = await prisma.user.create({
      data: {
        name: 'Aarav Sharma',
        email: 'aarav@example.com',
        passwordHash: 'hashed_secret_1',
      },
    });

    const admin = await prisma.user.create({
      data: {
        name: 'Priya Admin',
        email: 'admin@example.com',
        passwordHash: 'hashed_secret_2',
        role: 'ADMIN',
      },
    });

    expect(user.role).toBe('USER');
    expect(admin.role).toBe('ADMIN');

    await expect(
      prisma.user.create({
        data: {
          name: 'Duplicate User',
          email: 'aarav@example.com',
          passwordHash: 'hashed_secret_3',
        },
      }),
    ).rejects.toThrow();
  });

  it('creates an Event with Decimal money precision and enforces unique eventCode', async () => {
    const eventDate = new Date('2026-12-25T18:30:00.000Z');

    const event = await prisma.event.create({
      data: {
        eventCode: 'EVT-2026-001',
        name: 'Incubyte Tech Summit',
        venue: 'Pune Convention Center',
        category: 'Technology',
        eventDate,
        ticketPrice: '499.99',
        availableSeats: 100,
      },
    });

    expect(event.eventCode).toBe('EVT-2026-001');
    expect(event.ticketPrice.toFixed(2)).toBe('499.99');
    expect(event.eventDate.toISOString()).toBe(eventDate.toISOString());

    await expect(
      prisma.event.create({
        data: {
          eventCode: 'EVT-2026-001',
          name: 'Duplicate Code Event',
          venue: 'Mumbai',
          category: 'Technology',
          eventDate,
          ticketPrice: '200.00',
          availableSeats: 50,
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects negative availableSeats or negative ticketPrice via DB CHECK constraints', async () => {
    await expect(
      prisma.event.create({
        data: {
          eventCode: 'EVT-NEG-SEATS',
          name: 'Invalid Seats Event',
          venue: 'Delhi',
          category: 'Music',
          eventDate: new Date('2026-12-26T18:00:00.000Z'),
          ticketPrice: '100.00',
          availableSeats: -1,
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.event.create({
        data: {
          eventCode: 'EVT-NEG-PRICE',
          name: 'Invalid Price Event',
          venue: 'Delhi',
          category: 'Music',
          eventDate: new Date('2026-12-26T18:00:00.000Z'),
          ticketPrice: '-10.00',
          availableSeats: 10,
        },
      }),
    ).rejects.toThrow();
  });

  it('creates Booking linked to User and Event and enforces quantity > 0 & Restrict delete', async () => {
    const user = await prisma.user.create({
      data: {
        name: 'Riya Verma',
        email: 'riya@example.com',
        passwordHash: 'hashed_secret',
      },
    });

    const event = await prisma.event.create({
      data: {
        eventCode: 'EVT-BOOK-001',
        name: 'Standup Night',
        venue: 'Bangalore Arena',
        category: 'Comedy',
        eventDate: new Date('2026-12-28T19:00:00.000Z'),
        ticketPrice: '250.50',
        availableSeats: 40,
      },
    });

    const booking = await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        quantity: 2,
        totalPrice: '501.00',
      },
      include: {
        user: true,
        event: true,
      },
    });

    expect(booking.status).toBe('CONFIRMED');
    expect(booking.quantity).toBe(2);
    expect(booking.totalPrice.toFixed(2)).toBe('501.00');
    expect(booking.bookedAt).toBeInstanceOf(Date);
    expect(booking.user.email).toBe('riya@example.com');
    expect(booking.event.eventCode).toBe('EVT-BOOK-001');

    // Quantity <= 0 must be rejected by CHECK constraint
    await expect(
      prisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          quantity: 0,
          totalPrice: '0.00',
        },
      }),
    ).rejects.toThrow();

    // Deleting Event or User with existing bookings must fail (onDelete: Restrict)
    await expect(prisma.event.delete({ where: { id: event.id } })).rejects.toThrow();
    await expect(prisma.user.delete({ where: { id: user.id } })).rejects.toThrow();
  });
});
