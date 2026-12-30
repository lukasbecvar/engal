import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
    plugins: [react({ include: /\.js$/ })],

    // components are in .js files
    esbuild: {
        loader: 'jsx',
        include: /(src|tests)\/.*\.js$/,
        exclude: [],
        jsx: 'automatic'
    },
    optimizeDeps: {
        esbuildOptions: { loader: { '.js': 'jsx' } }
    },

    // development server
    server: {
        host: true,
        port: 3000,
        strictPort: true
    },
    build: {
        outDir: 'build'
    },

    // frontend tests
    test: {
        environment: 'jsdom',
        include: ['tests/**/*Test.js'],
        restoreMocks: true
    }
})
