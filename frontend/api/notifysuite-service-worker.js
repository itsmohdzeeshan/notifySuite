// api/push-worker.js
import fs from 'fs';
import path from 'path';

export default function handler(req, res) {
  // Set proper headers for service worker with enhanced security
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Service-Worker-Allowed', '/');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Cache-Control', 'public, max-age=3600'); // Cache for 1 hour
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  // Add content security policy for service worker
  res.setHeader('Content-Security-Policy', "script-src 'self' 'unsafe-inline' https://www.gstatic.com; object-src 'none';");

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  try {
    // Read the actual push-worker.js file from the dist directory
    const filePath = path.join(process.cwd(), 'dist', 'push-worker.js');
    const fileContent = fs.readFileSync(filePath, 'utf8');
    
    res.status(200).send(fileContent);
  } catch (error) {
    console.error('Error reading push-worker.js:', error);
    res.status(500).send('// Error loading push-worker.js');
  }
}
