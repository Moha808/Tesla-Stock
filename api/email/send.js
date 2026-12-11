export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return res.status(200).json({ skipped: true, reason: 'RESEND_API_KEY not configured' });
  }

  const { to, subject, text } = req.body || {};
  if (!to || !subject || !text) {
    return res.status(400).json({ error: 'Missing required email fields (to, subject, text).' });
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || 'VoltEdge Capital <onboarding@resend.dev>',
        to: Array.isArray(to) ? to : [to],
        subject: String(subject).slice(0, 200),
        text: String(text).slice(0, 4000),
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(502).json({ error: data?.message || 'Email provider error' });
    }
    return res.status(200).json({ sent: true, id: data.id });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Failed to send email' });
  }
}
