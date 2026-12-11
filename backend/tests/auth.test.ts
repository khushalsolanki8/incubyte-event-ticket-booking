import bcrypt from 'bcrypt';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { env } from '../src/config/env';
import { prisma } from '../src/config/prisma';
import { authenticate, authorizeRole } from '../src/middlewares/authMiddleware';
import { errorHandler } from '../src/middlewares/errorHandler';

describe('Authentication & Authorization', () => {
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

  describe('POST /api/auth/register', () => {
    it('registers a new USER, hashes password with bcrypt, and returns a JWT', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Aarav Sharma',
        email: '  Aarav@Example.com ',
        password: 'Password123!',
      });

      expect(response.status).toBe(201);
      expect(response.body.token).toEqual(expect.any(String));
      expect(response.body.user).toEqual({
        id: expect.any(String),
        name: 'Aarav Sharma',
        email: 'aarav@example.com',
        role: 'USER',
      });
      expect(response.body.user).not.toHaveProperty('passwordHash');

      const dbUser = await prisma.user.findUnique({
        where: { email: 'aarav@example.com' },
      });
      expect(dbUser).not.toBeNull();
      expect(dbUser!.passwordHash).not.toBe('Password123!');
      expect(await bcrypt.compare('Password123!', dbUser!.passwordHash)).toBe(true);

      const decoded = jwt.verify(response.body.token, env.jwtSecret) as {
        userId: string;
        role: string;
      };
      expect(decoded.userId).toBe(dbUser!.id);
      expect(decoded.role).toBe('USER');
    });

    it('always assigns USER role even if role ADMIN is sent in request body', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        password: 'Password123!',
        role: 'ADMIN',
      });

      expect(response.status).toBe(201);
      expect(response.body.user.role).toBe('USER');
    });

    it('returns 409 when registering with an already registered email', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'First User',
        email: 'dup@example.com',
        password: 'Password123!',
      });

      const response = await request(app).post('/api/auth/register').send({
        name: 'Second User',
        email: 'DUP@example.com',
        password: 'Password123!',
      });

      expect(response.status).toBe(409);
      expect(response.body).toEqual({ error: 'Email is already registered' });
    });

    it('returns 400 when registration input is invalid', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: '',
        email: 'not-an-email',
        password: '123',
      });

      expect(response.status).toBe(400);
      expect(response.body.error).toEqual(expect.any(String));
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in a valid USER and returns JWT token', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Riya Verma',
        email: 'riya@example.com',
        password: 'Password123!',
      });

      const response = await request(app).post('/api/auth/login').send({
        email: 'RIYA@example.com',
        password: 'Password123!',
      });

      expect(response.status).toBe(200);
      expect(response.body.token).toEqual(expect.any(String));
      expect(response.body.user).toEqual({
        id: expect.any(String),
        name: 'Riya Verma',
        email: 'riya@example.com',
        role: 'USER',
      });
    });

    it('logs in an ADMIN user with ADMIN role in JWT', async () => {
      const passwordHash = await bcrypt.hash('AdminPass123!', 10);
      const admin = await prisma.user.create({
        data: {
          name: 'Admin User',
          email: 'admin@example.com',
          passwordHash,
          role: 'ADMIN',
        },
      });

      const response = await request(app).post('/api/auth/login').send({
        email: 'admin@example.com',
        password: 'AdminPass123!',
      });

      expect(response.status).toBe(200);
      expect(response.body.user.role).toBe('ADMIN');

      const decoded = jwt.verify(response.body.token, env.jwtSecret) as {
        userId: string;
        role: string;
      };
      expect(decoded.userId).toBe(admin.id);
      expect(decoded.role).toBe('ADMIN');
    });

    it('returns 401 for wrong password or unknown email', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Riya Verma',
        email: 'riya@example.com',
        password: 'Password123!',
      });

      const wrongPass = await request(app).post('/api/auth/login').send({
        email: 'riya@example.com',
        password: 'WrongPassword!',
      });
      expect(wrongPass.status).toBe(401);
      expect(wrongPass.body).toEqual({ error: 'Invalid email or password' });

      const unknownEmail = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'Password123!',
      });
      expect(unknownEmail.status).toBe(401);
      expect(unknownEmail.body).toEqual({ error: 'Invalid email or password' });
    });

    it('returns 400 when login input is invalid', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: 'bad-email',
      });

      expect(response.status).toBe(400);
      expect(response.body.error).toEqual(expect.any(String));
    });
  });

  describe('Auth Middleware & Role-Based Authorization', () => {
    it('protects GET /api/auth/me and rejects missing or invalid tokens', async () => {
      const noToken = await request(app).get('/api/auth/me');
      expect(noToken.status).toBe(401);

      const badFormat = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Token abc');
      expect(badFormat.status).toBe(401);

      const invalidJwt = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(invalidJwt.status).toBe(401);

      const registerRes = await request(app).post('/api/auth/register').send({
        name: 'Karan Mehta',
        email: 'karan@example.com',
        password: 'Password123!',
      });

      const validRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${registerRes.body.token}`);

      expect(validRes.status).toBe(200);
      expect(validRes.body.user).toEqual({
        id: registerRes.body.user.id,
        name: 'Karan Mehta',
        email: 'karan@example.com',
        role: 'USER',
      });

      const expiredToken = jwt.sign(
        { userId: registerRes.body.user.id, role: 'USER' },
        env.jwtSecret,
        { expiresIn: -1 },
      );
      const expiredRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(expiredRes.status).toBe(401);
      expect(expiredRes.body).toEqual({ error: 'Invalid or expired token' });
    });

    it('returns 400 for malformed JSON body', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send('{"email": "broken');

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: 'Invalid JSON payload' });
    });

    it('allows ADMIN and rejects USER (403) on role-protected routes', async () => {
      const testApp = express();
      testApp.get(
        '/admin-only',
        authenticate,
        authorizeRole('ADMIN'),
        (_req, res) => {
          res.status(200).json({ message: 'Admin access granted' });
        },
      );
      testApp.use(errorHandler);

      const userRes = await request(app).post('/api/auth/register').send({
        name: 'Normal User',
        email: 'normal@example.com',
        password: 'Password123!',
      });

      const userAttempt = await request(testApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${userRes.body.token}`);
      expect(userAttempt.status).toBe(403);
      expect(userAttempt.body).toEqual({
        error: 'Forbidden: insufficient permissions',
      });

      const passwordHash = await bcrypt.hash('AdminPass123!', 10);
      await prisma.user.create({
        data: {
          name: 'Admin User',
          email: 'admin@example.com',
          passwordHash,
          role: 'ADMIN',
        },
      });
      const adminLogin = await request(app).post('/api/auth/login').send({
        email: 'admin@example.com',
        password: 'AdminPass123!',
      });

      const adminAttempt = await request(testApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${adminLogin.body.token}`);
      expect(adminAttempt.status).toBe(200);
      expect(adminAttempt.body).toEqual({ message: 'Admin access granted' });
    });
  });
});
