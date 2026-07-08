import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api');

  app.enableCors({
    origin: true,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Swagger + Scalar API docs
  const config = new DocumentBuilder()
    .setTitle('App Builder API')
    .setDescription('AI-Powered HighLevel App Builder Backend')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);

  // Swagger UI at /api/swagger
  SwaggerModule.setup('api/swagger', app, document);

  // Scalar docs at /api/docs
  app.use(
    '/api/docs',
    apiReference({
      content: document,
    }),
  );

  const port = process.env.PORT || 3002;
  await app.listen(port);
  console.log(`🚀 Server running on http://localhost:${port}`);
  console.log(`📚 Scalar Docs at http://localhost:${port}/api/docs`);
  console.log(`📚 Swagger UI at http://localhost:${port}/api/swagger`);
}

bootstrap();
