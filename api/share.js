import crypto from 'node:crypto';
import { put, list } from '@vercel/blob';

const ID_PATTERN = /^[A-Za-z0-9_-]{4,32}$/;

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

export default async function handler(req, res) {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(503).json({
      error: 'Vercel Blob store is not connected. Go to Vercel Dashboard -> Storage -> Create Blob Store and redeploy.'
    });
  }

  // POST /api/share -> Save dataset snapshot and return short share ID
  if (req.method === 'POST') {
    try {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const rows = body?.rows;

      if (!Array.isArray(rows) || rows.length === 0) {
        return res.status(400).json({ error: 'Invalid or empty dataset.' });
      }
      if (rows.length > 25000) {
        return res.status(413).json({ error: 'Dataset exceeds maximum limit of 25,000 rows.' });
      }

      const id = crypto.randomBytes(6).toString('base64url');
      const pathname = `shares/${id}.json`;
      const payload = JSON.stringify({
        version: 1,
        createdAt: new Date().toISOString(),
        count: rows.length,
        rows
      });

      await put(pathname, payload, {
        access: 'public',
        addRandomSuffix: false,
        contentType: 'application/json; charset=utf-8'
      });

      return res.status(201).json({ id, count: rows.length });
    } catch (err) {
      console.error('POST /api/share failed:', err);
      return res.status(500).json({ error: 'Failed to save shared dataset.' });
    }
  }

  // GET /api/share?id=<id> -> Load dataset snapshot by short share ID
  if (req.method === 'GET') {
    try {
      const id = String(req.query?.id || '').trim();
      if (!ID_PATTERN.test(id)) {
        return res.status(400).json({ error: 'Invalid share ID.' });
      }

      const pathname = `shares/${id}.json`;
      const { blobs } = await list({ prefix: pathname, limit: 5 });
      const blob = blobs.find(b => b.pathname === pathname);

      if (!blob) {
        return res.status(404).json({ error: 'Shared report not found.' });
      }

      const blobRes = await fetch(blob.url);
      if (!blobRes.ok) {
        return res.status(502).json({ error: 'Failed to retrieve shared dataset from storage.' });
      }

      const data = await blobRes.json();
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      return res.status(200).json(data);
    } catch (err) {
      console.error('GET /api/share failed:', err);
      return res.status(500).json({ error: 'Failed to load shared dataset.' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed.' });
}
