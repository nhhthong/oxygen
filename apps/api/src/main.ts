import 'reflect-metadata';
import {NestFactory} from '@nestjs/core';
import {AppModule} from './app.module';
import {setupApp} from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {bodyParser: false});
  setupApp(app);
  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port);
}

void bootstrap();
