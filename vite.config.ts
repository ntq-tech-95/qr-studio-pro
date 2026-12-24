import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Serves built Windows installers from `release/` under `/downloads/*.exe`
 * during `vite` dev and `vite preview` without bloating `dist/` or Electron packages.
 */
function serveLocalReleaseInstallers(): Plugin {
  const releaseDir = path.resolve(__dirname, 'release');
  const fileMap: Record<string, string> = {
    '/downloads/QR-Studio-Pro-1.0.0-Setup-x64.exe': 'QR-Studio-Pro-1.0.0-Setup-x64.exe',
    '/downloads/QR-Studio-Pro-1.0.0-Portable-x64.exe': 'QR-Studio-Pro-1.0.0-Portable-x64.exe',
  };

  const attachMiddleware = (middlewares: {
    use: (
      fn: (
        req: import('node:http').IncomingMessage,
        res: import('node:http').ServerResponse,
        next: () => void
      ) => void
    ) => void;
  }) => {
    middlewares.use((req, res, next) => {
      const urlPath = (req.url || '').split('?')[0];
      const realFilename = fileMap[urlPath];
      if (!realFilename) {
        next();
        return;
      }

      const fullPath = path.join(releaseDir, realFilename);
      if (!fs.existsSync(fullPath)) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end('Chưa tìm thấy tệp bộ cài trong thư mục release/.');
        return;
      }

      const stat = fs.statSync(fullPath);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Length', String(stat.size));
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${realFilename}"`
      );
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(fullPath).pipe(res);
    });
  };

  return {
    name: 'serve-local-release-installers',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), serveLocalReleaseInstallers()],
  server: {
    port: 5173,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('@zxing')) return 'vendor-zxing';
            if (id.includes('pdfjs-dist')) return 'vendor-pdfjs';
            if (id.includes('xlsx')) return 'vendor-xlsx';
            if (id.includes('jspdf') || id.includes('html2canvas')) return 'vendor-jspdf';
            if (id.includes('jszip')) return 'vendor-jszip';
            if (id.includes('lucide-react')) return 'vendor-icons';
            if (id.includes('react') || id.includes('react-dom')) return 'vendor-react';
          }
        },
      },
    },
  },
});
