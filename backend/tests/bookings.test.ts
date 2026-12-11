import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/config/prisma';

const FUTURE_DATE = '2027-06-15T18:00:00.000Z';
const PAST_DATE = '2024-01-10T10:00:00.000Z';

async function createUserAndToken(
  role: 'ADMIN' | 'USER',
  email: string,
): Promise<{ token: string; userId: string }> {
  const passwordHash = await bcrypt.hash('Password123!', 10);
  const user = await prisma.user.create({
    data: {
      name: role === 'ADMIN' ? 'Admin User' : 'Booking User',
      email,
      passwordHash,
      role,
    },
  });

  const loginRes = await request(app).post('/api/auth/login').send({
    email,
    password: 'Password123!',
  });

  return { token: loginRes.body.token, userId: user.id };
}

describe('Ticket Booking APIs', () => {
  let user1Token: string;
  let user1Id: string;
  let user2Token: string;

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const u1 = await createUserAndToken('USER', 'user1@bookings.com');
    const u2 = await createUserAndToken('USER', 'user2@bookings.com');
    user1Token = u1.token;
    user1Id = u1.userId;
    user2Token = u2.token;
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, decrements availableSeats, and locks totalPrice at booking time', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-BOOK-1',
          name: 'Rock Concert',
          venue: 'Pune Arena',
          category: 'Music',
          eventDate: new Date(FUTURE_DATE),
          ticketPrice: '250.50',
          availableSeats: 10,
        },
      });

      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ quantity: 3 });

      expect(response.status).toBe(201);
      expect(response.body.booking).toMatchObject({
        id: expect.any(String),
        userId: user1Id,
        eventId: event.id,
        quantity: 3,
        totalPrice: 751.5,
        status: 'CONFIRMED',
        bookedAt: expect.any(String),
      });

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent?.availableSeats).toBe(7);

      // Even if event price changes later, existing booking totalPrice stays 751.5
      await prisma.event.update({
        where: { id: event.id },
        data: { ticketPrice: '999.00' },
      });
      const dbBooking = await prisma.booking.findUnique({
        where: { id: response.body.booking.id },
      });
      expect(Number(dbBooking?.totalPrice)).toBe(751.5);
    });

    it('rejects unauthenticated requests (401), invalid quantity (400), and missing event (404)', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-VAL-1',
          name: 'Tech Talk',
          venue: 'Mumbai',
          category: 'Tech',
          eventDate: new Date(FUTURE_DATE),
          ticketPrice: '100.00',
          availableSeats: 5,
        },
      });

      const unauth = await request(app)
        .post(`/api/events/${event.id}/book`)
        .send({ quantity: 1 });
      expect(unauth.status).toBe(401);

      const zeroQty = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ quantity: 0 });
      expect(zeroQty.status).toBe(400);

      const floatQty = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ quantity: 1.5 });
      expect(floatQty.status).toBe(400);

      const notFound = await request(app)
        .post('/api/events/00000000-0000-4000-8000-000000000000/book')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ quantity: 1 });
      expect(notFound.status).toBe(404);

      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.availableSeats).toBe(5);
    });

    it('rejects booking more tickets than availableSeats (409) without changing seats', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-SEAT-LIMIT',
          name: 'Limited Show',
          venue: 'Delhi',
          category: 'Comedy',
          eventDate: new Date(FUTURE_DATE),
          ticketPrice: '300.00',
          availableSeats: 2,
        },
      });

      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ quantity: 3 });

      expect(response.status).toBe(409);
      expect(response.body).toEqual({ error: 'Not enough available seats' });

      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.availableSeats).toBe(2);
    });

    it('rejects booking a past event (400) without changing seats', async () => {
      const pastEvent = await prisma.event.create({
        data: {
          eventCode: 'EVT-PAST-BOOK',
          name: 'Past Show',
          venue: 'Delhi',
          category: 'Music',
          eventDate: new Date(PAST_DATE),
          ticketPrice: '200.00',
          availableSeats: 10,
        },
      });

      const response = await request(app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ quantity: 2 });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: 'Cannot book tickets for past events' });

      const unchanged = await prisma.event.findUnique({ where: { id: pastEvent.id } });
      expect(unchanged?.availableSeats).toBe(10);
    });

    it('prevents overbooking during simultaneous bookings', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-RACE-1',
          name: 'Hot Ticket Show',
          venue: 'Bangalore',
          category: 'Music',
          eventDate: new Date(FUTURE_DATE),
          ticketPrice: '500.00',
          availableSeats: 5,
        },
      });

      const [res1, res2] = await Promise.all([
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${user1Token}`)
          .send({ quantity: 3 }),
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${user2Token}`)
          .send({ quantity: 3 }),
      ]);

      const statuses = [res1.status, res2.status].sort();
      expect(statuses).toEqual([201, 409]);

      const updated = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updated?.availableSeats).toBe(2);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the authenticated user bookings with event details', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-MY-BOOK',
          name: 'Indie Fest',
          venue: 'Goa',
          category: 'Music',
          eventDate: new Date(FUTURE_DATE),
          ticketPrice: '400.00',
          availableSeats: 20,
        },
      });

      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ quantity: 2 });

      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user2Token}`)
        .send({ quantity: 1 });

      const unauth = await request(app).get('/api/bookings/me');
      expect(unauth.status).toBe(401);

      const res = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${user1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.bookings).toHaveLength(1);
      expect(res.body.bookings[0]).toMatchObject({
        userId: user1Id,
        quantity: 2,
        totalPrice: 800,
        status: 'CONFIRMED',
        event: {
          id: event.id,
          eventCode: 'EVT-MY-BOOK',
          name: 'Indie Fest',
        },
      });
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('allows booking owner to cancel once, returns seats, and blocks double cancel / non-owner', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-CANCEL-1',
          name: 'Comedy Night',
          venue: 'Hyderabad',
          category: 'Comedy',
          eventDate: new Date(FUTURE_DATE),
          ticketPrice: '300.00',
          availableSeats: 10,
        },
      });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ quantity: 4 });
      const bookingId = bookRes.body.booking.id;

      // Non-owner cannot cancel (403)
      const nonOwner = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user2Token}`);
      expect(nonOwner.status).toBe(403);

      // Owner cancels (200)
      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user1Token}`);
      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking.status).toBe('CANCELLED');

      const afterCancel = await prisma.event.findUnique({ where: { id: event.id } });
      expect(afterCancel?.availableSeats).toBe(10);

      // Double cancel rejected (409) and seats not incremented again
      const doubleCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user1Token}`);
      expect(doubleCancel.status).toBe(409);

      const afterDouble = await prisma.event.findUnique({ where: { id: event.id } });
      expect(afterDouble?.availableSeats).toBe(10);
    });

    it('rejects cancellation after event has started (400)', async () => {
      const pastEvent = await prisma.event.create({
        data: {
          eventCode: 'EVT-STARTED',
          name: 'Started Event',
          venue: 'Chennai',
          category: 'Tech',
          eventDate: new Date(PAST_DATE),
          ticketPrice: '150.00',
          availableSeats: 5,
        },
      });

      const booking = await prisma.booking.create({
        data: {
          userId: user1Id,
          eventId: pastEvent.id,
          quantity: 2,
          totalPrice: '300.00',
          status: 'CONFIRMED',
        },
      });

      const res = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${user1Token}`);

      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        error: 'Cannot cancel booking after event has started',
      });
    });
  });
});
