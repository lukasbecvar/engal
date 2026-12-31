import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { transformWithOxc } from 'vite'

// components are in .js files, vite supports jsx only in .jsx files
const jsxInJsPlugin = {
    name: 'jsx-in-js',
    enforce: 'pre',
    transform: {
        filter: { id: /\/(src|tests)\/.*\.js$/ },
        handler: (code, id) => transformWithOxc(code, id, { lang: 'jsx', jsx: { runtime: 'automatic' } })
    }
}

export default defineConfig({
    plugins: [jsxInJsPlugin, react({ include: /\.js$/ })],

    // dependency scanner must know about jsx in .js files too
    optimizeDeps: {
        rolldownOptions: { moduleTypes: { '.js': 'jsx' } }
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
