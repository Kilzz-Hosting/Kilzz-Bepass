// Vercel Serverless Function: POST /api/bypass
// Forwards the request to keybypass.net with the API key (kept server-side).
const API_URL = 'https://keybypass.net/api/v1/bypass';

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const apiKey = process.env.KEYBYPASS_API_KEY || 'kbpss10245';
  if (!apiKey) {
    return res.status(500).json({ success: false, error: 'Server is missing KEYBYPASS_API_KEY' });
  }

  let url;
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    url = new URL(body && body.url).href;
  } catch {
    return res.status(400).json({ success: false, error: 'Invalid URL' });
  }

  try {
    const upstream = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey },
      body: JSON.stringify({ url })
    });
    const text = await upstream.text();
    res.status(upstream.status).setHeader('Content-Type', 'application/json').send(text);
  } catch (err) {
    console.error('Upstream error:', err.message);
    res.status(502).json({ success: false, error: 'Could not reach the bypass API' });
  }
};
