import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';

describe('AppBuilder API (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Health Check', () => {
    it('should return 404 for root (no root handler)', () => {
      return request(app.getHttpServer()).get('/').expect(404);
    });
  });

  describe('Auth Module', () => {
    it('GET /api/auth/highlevel/connect - should require auth', () => {
      return request(app.getHttpServer())
        .get('/api/auth/highlevel/connect')
        .expect(401);
    });

    it('GET /api/auth/highlevel/status - should require auth', () => {
      return request(app.getHttpServer())
        .get('/api/auth/highlevel/status')
        .expect(401);
    });
  });

  describe('Projects Module', () => {
    it('GET /api/projects - should require auth', () => {
      return request(app.getHttpServer())
        .get('/api/projects')
        .expect(401);
    });

    it('POST /api/projects - should require auth', () => {
      return request(app.getHttpServer())
        .post('/api/projects')
        .send({ name: 'Test' })
        .expect(401);
    });
  });

  describe('Files Module', () => {
    it('GET /api/projects/test-id/files - should require auth', () => {
      return request(app.getHttpServer())
        .get('/api/projects/test-id/files')
        .expect(401);
    });
  });

  describe('Chat Module', () => {
    it('GET /api/projects/test-id/chat/history - should require auth', () => {
      return request(app.getHttpServer())
        .get('/api/projects/test-id/chat/history')
        .expect(401);
    });

    it('POST /api/projects/test-id/chat/generate - should require auth', () => {
      return request(app.getHttpServer())
        .post('/api/projects/test-id/chat/generate')
        .send({ message: 'test' })
        .expect(401);
    });
  });

  describe('Snapshots Module', () => {
    it('GET /api/projects/test-id/snapshots - should require auth', () => {
      return request(app.getHttpServer())
        .get('/api/projects/test-id/snapshots')
        .expect(401);
    });
  });
});
