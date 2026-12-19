import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { existsSync } from 'fs';
import { join } from 'path';
import { __express as hbsExpressEngine } from 'hbs';

import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { runAutoMigrate } from './database/auto-migrate';
import { UPLOAD_DIR } from './modules/uploads/uploads.controller';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    abortOnError: process.env.NODE_ENV !== 'development',
  });

  app.enableCors({ origin: true, credentials: true });
  app.useBodyParser('json', { limit: '10mb' });

  // 上传的图片走本机磁盘，/uploads 直接静态托管
  app.useStaticAssets(UPLOAD_DIR, { prefix: '/uploads/' });

  // 生产环境由同一个 Node 进程托管前端构建产物
  const clientDir = join(process.cwd(), 'dist/client');
  if (existsSync(clientDir)) {
    app.useStaticAssets(clientDir, { index: false });
  }

  // 注册视图引擎，渲染 client 目录下的 html 文件
  app.setBaseViewsDir(clientDir);
  app.setViewEngine('html');
  app.engine('html', hbsExpressEngine);

  const logger = new Logger('Bootstrap');
  const host = process.env.SERVER_HOST || '0.0.0.0';
  // 云平台（Render / Koyeb / Railway）会注入 PORT，优先级高于本地默认端口
  const port = Number(process.env.PORT || process.env.SERVER_PORT || '3000');

  // 首次启动自动建表、创建超管与邀请码；失败不阻断启动，错误进日志
  if (process.env.DATABASE_URL) {
    try {
      await runAutoMigrate(process.env.DATABASE_URL, logger);
    } catch (error: unknown) {
      logger.error(
        `自动初始化数据库失败：${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  await app.listen(port, host);
  logger.log(`Server running on http://${host}:${port}`);
  logger.log(`API endpoints ready at http://${host}:${port}/api`);
}

bootstrap();
