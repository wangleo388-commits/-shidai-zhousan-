import path from 'path';
import { defineConfig } from '@lark-apaas/coding-preset-vite-react';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'client/src'),
      // 平台客户端运行时替换成本地实现，脱离平台也能构建
      '@lark-apaas/client-toolkit': path.resolve(
        __dirname,
        'client/src/platform/client-toolkit',
      ),
    },
  },
});
