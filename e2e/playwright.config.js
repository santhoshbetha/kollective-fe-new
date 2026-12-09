// @ts-check
/* global process */
import { defineConfig, devices } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Automatically load .env from kollective-elixir/.env if present
const envPath = path.resolve(__dirname, '../../kollective-elixir/.env');
if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith('#')) {
            const match = trimmed.match(/^([^=]+)=(.*)$/);
            if (match) {
                const key = match[1].trim();
                let val = match[2].trim();
                if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
                    val = val.slice(1, -1);
                }
                if (!process.env[key]) {
                    process.env[key] = val;
                }
            }
        }
    }
}
export default defineConfig({
    testDir: __dirname,
    testMatch: '**/*.spec.js',
    testIgnore: ['**/node_modules/**', '**/src/**'],
    outputDir: path.resolve(__dirname, 'test-results'),
    // 45s was too tight for a cold Vite dev-server boot: the first page load
    // can exceed it and flake the auth.setup / first spec with a navigation
    // timeout. 120s gives the cold transform enough headroom while keeping
    // normal (warm) runs fast.
    timeout: 120_000,
    expect: { timeout: 10_000 },
    retries: process.env.CI ? 1 : 0,
    workers: 1, // shared seeded DB — serial execution only
    reporter: [['list'], ['html', { open: 'never' }]],

    use: {
        baseURL: 'http://127.0.0.1:5173',
        trace: 'on-first-retry',
        screenshot: 'only-on-failure',
    },

    projects: [
        {
            name: 'setup',
            testMatch: /auth\.setup\.js/,
        },
        {
            name: 'alice',
            testMatch: /.*\.spec\.js/,
            use: { ...devices['Desktop Chrome'], storageState: path.resolve(__dirname, '.auth/alice.json') },
            dependencies: ['setup'],
        },
        {
            name: 'bob',
            testMatch: /.*\.spec\.js/,
            use: { ...devices['Desktop Chrome'], storageState: path.resolve(__dirname, '.auth/bob.json') },
            dependencies: ['setup'],
        },
        // Anonymous / logged-out tests (fresh context, no storage state)
        {
            name: 'guest',
            testMatch: /.*\.spec\.js/,
            use: { ...devices['Desktop Chrome'] },
            dependencies: ['setup'],
        },
    ],

    webServer: [
        {
            command: 'mix phx.server',
            cwd: path.resolve(__dirname, '../../kollective-elixir'),
            url: 'http://127.0.0.1:4002/api/health',
            env: {
                MIX_ENV: 'e2e',
                PORT: '4002',
                R2_ACCESS_KEY_ID: process.env.R2_ACCESS_KEY_ID || '',
                R2_SECRET_ACCESS_KEY: process.env.R2_SECRET_ACCESS_KEY || '',
            },
            reuseExistingServer: !process.env.CI,
            timeout: 120_000,
        },
        {
            command: 'npm run dev -- --host 127.0.0.1 --port 5173 --strictPort',
            cwd: path.resolve(__dirname, '..'),
            url: 'http://127.0.0.1:5173',
            env: {
                VITE_API_ORIGIN: 'http://localhost:4002',
                VITE_API_URL: 'http://localhost:4002/api/v1',
                VITE_WS_URL: 'ws://localhost:4002/socket',
                VITE_DISABLE_MOCK_AUTH: 'true',
            },
            reuseExistingServer: !process.env.CI,
            timeout: 60_000,
        },
    ],
});
