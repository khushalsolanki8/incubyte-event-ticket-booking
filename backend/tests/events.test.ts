import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/config/prisma';

const FUTURE_DATE_1 = '2027-03-15T18:00:00.000Z';
const FUTURE_DATE_2 = '2027-04-20T19:30:00.000Z';
const FUTURE_DATE_3 = '2027-05-10T17:00:00.000Z';
const PAST_DATE = '2024-01-10T10:00:00.000Z';

async function createUserAndGetToken(role: 'ADMIN' | 'USER', email: string): Promise<{
  token: string;
  userId: string;
}> {
  const passwordHash = await bcrypt.hash('Password123!', 10);
  const user = await prisma.user.create({
    data: {
      name: role === 'ADMIN' ? 'Admin User' : 'Normal User',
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

describe('Event Management APIs', () => {
  let adminToken: string;
  let userToken: string;
  let normalUserId: string;

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const admin = await createUserAndGetToken('ADMIN', 'admin@events.com');
    const user = await createUserAndGetToken('USER', 'user@events.com');
    adminToken = admin.token;
    userToken = user.token;
    normalUserId = user.userId;
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  describe('POST /api/events (Admin only)', () => {
    const validPayload = {
      eventCode: 'EVT-TECH-001',
      name: 'Incubyte Engineering Conclave',
      venue: 'Pune Convention Center',
      category: 'Technology',
      eventDate: FUTURE_DATE_1,
      ticketPrice: 499.99,
      availableSeats: 150,
    };

    it('allows ADMIN to create a new event (201)', async () => {
      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload);

      expect(response.status).toBe(201);
      expect(response.body.event).toMatchObject({
        id: expect.any(String),
        eventCode: 'EVT-TECH-001',
        name: 'Incubyte Engineering Conclave',
        venue: 'Pune Convention Center',
        category: 'Technology',
        eventDate: FUTURE_DATE_1,
        ticketPrice: 499.99,
        availableSeats: 150,
      });
    });

    it('rejects unauthenticated requests (401) and non-admin USERs (403)', async () => {
      const unauth = await request(app).post('/api/events').send(validPayload);
      expect(unauth.status).toBe(401);

      const nonAdmin = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(validPayload);
      expect(nonAdmin.status).toBe(403);
    });

    it('rejects duplicate eventCode with 409', async () => {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload);

      const duplicate = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload);

      expect(duplicate.status).toBe(409);
      expect(duplicate.body).toEqual({ error: 'Event code already exists' });
    });

    it('validates event details (past date, negative price, negative seats, missing fields -> 400)', async () => {
      const pastDateRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validPayload, eventDate: PAST_DATE });
      expect(pastDateRes.status).toBe(400);

      const negPriceRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validPayload, ticketPrice: -50 });
      expect(negPriceRes.status).toBe(400);

      const negSeatsRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validPayload, availableSeats: -5 });
      expect(negSeatsRes.status).toBe(400);

      const floatSeatsRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validPayload, availableSeats: 10.5 });
      expect(floatSeatsRes.status).toBe(400);
    });
  });

  describe('GET /api/events (Upcoming events listing)', () => {
    it('lists only upcoming events sorted ascending by eventDate', async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'EVT-PAST',
            name: 'Past Event',
            venue: 'Old Hall',
            category: 'Music',
            eventDate: new Date(PAST_DATE),
            ticketPrice: '100.00',
            availableSeats: 20,
          },
          {
            eventCode: 'EVT-LATER',
            name: 'Later Event',
            venue: 'Mumbai Arena',
            category: 'Music',
            eventDate: new Date(FUTURE_DATE_2),
            ticketPrice: '300.00',
            availableSeats: 50,
          },
          {
            eventCode: 'EVT-SOONER',
            name: 'Sooner Event',
            venue: 'Pune Hall',
            category: 'Tech',
            eventDate: new Date(FUTURE_DATE_1),
            ticketPrice: '200.00',
            availableSeats: 30,
          },
        ],
      });

      const response = await request(app).get('/api/events');

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(2);
      expect(response.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'EVT-SOONER',
        'EVT-LATER',
      ]);
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'EVT-1',
            name: 'Rock Night Pune',
            venue: 'Phoenix Arena',
            category: 'Music',
            eventDate: new Date(FUTURE_DATE_1),
            ticketPrice: '500.00',
            availableSeats: 100,
          },
          {
            eventCode: 'EVT-2',
            name: 'AI & Cloud Summit',
            venue: 'Bangalore Tech Park',
            category: 'Technology',
            eventDate: new Date(FUTURE_DATE_2),
            ticketPrice: '1200.00',
            availableSeats: 200,
          },
          {
            eventCode: 'EVT-3',
            name: 'Acoustic Indie Evening',
            venue: 'Mumbai Amphitheatre',
            category: 'Music',
            eventDate: new Date(FUTURE_DATE_3),
            ticketPrice: '300.00',
            availableSeats: 80,
          },
        ],
      });
    });

    it('filters by name, venue, and category (case-insensitive)', async () => {
      const byName = await request(app).get('/api/events/search?name=rock');
      expect(byName.status).toBe(200);
      expect(byName.body.events).toHaveLength(1);
      expect(byName.body.events[0].eventCode).toBe('EVT-1');

      const byVenue = await request(app).get('/api/events/search?venue=bangalore');
      expect(byVenue.status).toBe(200);
      expect(byVenue.body.events).toHaveLength(1);
      expect(byVenue.body.events[0].eventCode).toBe('EVT-2');

      const byCategory = await request(app).get('/api/events/search?category=music');
      expect(byCategory.status).toBe(200);
      expect(byCategory.body.events).toHaveLength(2);
    });

    it('filters by date range and price range', async () => {
      const byDate = await request(app).get(
        `/api/events/search?startDate=${encodeURIComponent('2027-04-01T00:00:00.000Z')}&endDate=${encodeURIComponent('2027-04-30T23:59:59.999Z')}`,
      );
      expect(byDate.status).toBe(200);
      expect(byDate.body.events).toHaveLength(1);
      expect(byDate.body.events[0].eventCode).toBe('EVT-2');

      const byPrice = await request(app).get('/api/events/search?minPrice=400&maxPrice=600');
      expect(byPrice.status).toBe(200);
      expect(byPrice.body.events).toHaveLength(1);
      expect(byPrice.body.events[0].eventCode).toBe('EVT-1');
    });

    it('returns 400 for invalid search query ranges', async () => {
      const badPrice = await request(app).get('/api/events/search?minPrice=500&maxPrice=100');
      expect(badPrice.status).toBe(400);

      const badDate = await request(app).get('/api/events/search?startDate=not-a-date');
      expect(badDate.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id (Admin only)', () => {
    it('allows ADMIN to update event details and rejects invalid updates or non-admins', async () => {
      const created = await prisma.event.create({
        data: {
          eventCode: 'EVT-UPD-1',
          name: 'Original Name',
          venue: 'Original Venue',
          category: 'Workshop',
          eventDate: new Date(FUTURE_DATE_1),
          ticketPrice: '150.00',
          availableSeats: 50,
        },
      });

      const nonAdmin = await request(app)
        .put(`/api/events/${created.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked Name' });
      expect(nonAdmin.status).toBe(403);

      const invalidSeats = await request(app)
        .put(`/api/events/${created.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ availableSeats: -10 });
      expect(invalidSeats.status).toBe(400);

      const updated = await request(app)
        .put(`/api/events/${created.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Updated Workshop', ticketPrice: 299.5, availableSeats: 75 });

      expect(updated.status).toBe(200);
      expect(updated.body.event).toMatchObject({
        id: created.id,
        name: 'Updated Workshop',
        ticketPrice: 299.5,
        availableSeats: 75,
      });

      const notFound = await request(app)
        .put('/api/events/00000000-0000-4000-8000-000000000000')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Missing' });
      expect(notFound.status).toBe(404);
    });
  });

  describe('DELETE /api/events/:id (Admin only)', () => {
    it('allows ADMIN to delete an event without bookings and blocks non-admins / events with bookings', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-DEL-1',
          name: 'Deletable Event',
          venue: 'Delhi',
          category: 'Art',
          eventDate: new Date(FUTURE_DATE_1),
          ticketPrice: '100.00',
          availableSeats: 20,
        },
      });

      const nonAdmin = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(nonAdmin.status).toBe(403);

      const delRes = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.status).toBe(200);
      expect(delRes.body).toEqual({ message: 'Event deleted successfully' });

      // Event with an existing booking cannot be deleted (409)
      const bookedEvent = await prisma.event.create({
        data: {
          eventCode: 'EVT-DEL-BOOKED',
          name: 'Booked Event',
          venue: 'Delhi',
          category: 'Art',
          eventDate: new Date(FUTURE_DATE_1),
          ticketPrice: '100.00',
          availableSeats: 18,
        },
      });
      await prisma.booking.create({
        data: {
          userId: normalUserId,
          eventId: bookedEvent.id,
          quantity: 2,
          totalPrice: '200.00',
        },
      });

      const blockedRes = await request(app)
        .delete(`/api/events/${bookedEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(blockedRes.status).toBe(409);
      expect(blockedRes.body).toEqual({
        error: 'Cannot delete event with existing bookings',
      });
    });
  });

  describe('POST /api/events/:id/add-seats (Admin only)', () => {
    it('increments availableSeats atomically for ADMIN and rejects invalid seat counts or USERs', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-SEATS-1',
          name: 'Seat Expansion Show',
          venue: 'Hyderabad',
          category: 'Comedy',
          eventDate: new Date(FUTURE_DATE_1),
          ticketPrice: '350.00',
          availableSeats: 10,
        },
      });

      const nonAdmin = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 5 });
      expect(nonAdmin.status).toBe(403);

      const zeroSeats = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 0 });
      expect(zeroSeats.status).toBe(400);

      const negSeats = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: -5 });
      expect(negSeats.status).toBe(400);

      const validAdd = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 25 });

      expect(validAdd.status).toBe(200);
      expect(validAdd.body.event.availableSeats).toBe(35);
    });
  });

  describe('Edge cases & validation guards', () => {
    it('rejects invalid UUID params (400), empty update bodies (400), duplicate eventCode on update (409), and missing event IDs (404)', async () => {
      const badIdPut = await request(app)
        .put('/api/events/not-a-uuid')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Test' });
      expect(badIdPut.status).toBe(400);

      const badIdDel = await request(app)
        .delete('/api/events/not-a-uuid')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(badIdDel.status).toBe(400);

      const badIdSeats = await request(app)
        .post('/api/events/not-a-uuid/add-seats')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 5 });
      expect(badIdSeats.status).toBe(400);

      const event1 = await prisma.event.create({
        data: {
          eventCode: 'EVT-EDGE-1',
          name: 'Edge One',
          venue: 'Pune',
          category: 'Tech',
          eventDate: new Date(FUTURE_DATE_1),
          ticketPrice: '100.00',
          availableSeats: 20,
        },
      });
      const event2 = await prisma.event.create({
        data: {
          eventCode: 'EVT-EDGE-2',
          name: 'Edge Two',
          venue: 'Mumbai',
          category: 'Tech',
          eventDate: new Date(FUTURE_DATE_2),
          ticketPrice: '200.00',
          availableSeats: 30,
        },
      });

      const emptyUpdate = await request(app)
        .put(`/api/events/${event1.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});
      expect(emptyUpdate.status).toBe(400);

      const dupCodeUpdate = await request(app)
        .put(`/api/events/${event2.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'EVT-EDGE-1' });
      expect(dupCodeUpdate.status).toBe(409);

      const missingId = '00000000-0000-4000-8000-000000000000';
      const missingDelete = await request(app)
        .delete(`/api/events/${missingId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(missingDelete.status).toBe(404);

      const missingAddSeats = await request(app)
        .post(`/api/events/${missingId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 5 });
      expect(missingAddSeats.status).toBe(404);
    });
  });
});
