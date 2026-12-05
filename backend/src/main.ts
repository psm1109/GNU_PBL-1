import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { getSupabaseConfig } from './database/supabase-rest';

async function bootstrap() {
  getSupabaseConfig();
  const app = await NestFactory.create(AppModule);

  const allowedOrigins = (process.env.CORS_ORIGINS ?? 'http://localhost:3000,http://127.0.0.1:3000,http://localhost,https://localhost,capacitor://localhost')
    .split(',').map((origin) => origin.trim()).filter(Boolean);
  app.enableCors({
    origin: allowedOrigins,
  });

  await app.listen(5000);
}
bootstrap();
