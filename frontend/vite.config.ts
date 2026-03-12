import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: parseInt(process.env.PORT || '5173'),
    host: true,
    allowedHosts: true,
    watch: {
      usePolling: true,
    },
    hmr: {
      clientPort: parseInt(process.env.PORT || '5173'),
    },
    proxy: {
      // Proxy all API routes to backend
      '/api': {
        target: 'http://backend:3000',
        changeOrigin: true,
        secure: false,
        configure: (proxy, options) => {
          proxy.on('proxyRes', (proxyRes, req, res) => {
            // Forward CORS headers from backend
            const corsHeaders = [
              'access-control-allow-origin',
              'access-control-allow-credentials',
              'access-control-allow-methods',
              'access-control-allow-headers',
              'vary'
            ];
            
            corsHeaders.forEach(header => {
              if (proxyRes.headers[header]) {
                res.setHeader(header, proxyRes.headers[header]);
              }
            });
          });
        }
      }
    }
  },
  build: {
    rollupOptions: {
      output: {
        // Ensure proper file extensions for better MIME type detection
        chunkFileNames: 'assets/[name]-[hash].js',
        entryFileNames: 'assets/[name]-[hash].js',
        assetFileNames: (assetInfo) => {
          const ext = assetInfo.name?.split('.').pop()?.toLowerCase();
          if (ext === 'js') {
            return 'assets/[name]-[hash].js';
          }
          if (ext === 'css') {
            return 'assets/[name]-[hash].css';
          }
          return 'assets/[name]-[hash].[ext]';
        }
      }
    }
  }
}) 