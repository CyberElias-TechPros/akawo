import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
        },
    },
    test: {
        globals: true,
        environment: 'node',
        include: ['test/**/*.test.{ts,tsx}'],
        env: {
            NODE_ENV: 'test',
            LOCAL_DEV: 'true',
            EXPOSE_RESET_LINKS: 'true',
            DATABASE_PATH: ':memory:',
            MEDIA_DIR: ':memory:',
        },
        setupFiles: [],
    },
});
