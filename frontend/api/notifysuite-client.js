// api/notifysuite-client.js
import fs from 'fs';
import path from 'path';

export default function handler(req, res) {
  // Set proper headers for JavaScript file
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Cache-Control', 'public, max-age=3600'); // Cache for 1 hour

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  try {
    // Read the actual notifysuite-client.js file from the dist directory
    const filePath = path.join(process.cwd(), 'dist', 'notifysuite-client.js');
    const fileContent = fs.readFileSync(filePath, 'utf8');
    
    res.status(200).send(fileContent);
  } catch (error) {
    console.error('Error reading notifysuite-client.js:', error);
    res.status(500).send('// Error loading notifysuite-client.js');
  }
}
  