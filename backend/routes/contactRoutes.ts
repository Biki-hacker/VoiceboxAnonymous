import express from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { BrevoClient } from '@getbrevo/brevo';

const router = express.Router();

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: 'Too many contact form submissions. Please try again after 15 minutes.',
  },
});

const brevoClient = process.env.BREVO_API_KEY
  ? new BrevoClient({
      apiKey: process.env.BREVO_API_KEY,
      ...(process.env.BREVO_API_BASE_URL ? { baseUrl: process.env.BREVO_API_BASE_URL } : {}),
    })
  : null;

if (!process.env.BREVO_API_KEY) console.error('🚨 BREVO_API_KEY is not set.');
if (!process.env.YOUR_RECEIVING_EMAIL) console.error('🚨 YOUR_RECEIVING_EMAIL is not set.');
if (!process.env.BREVO_SENDER_EMAIL) console.warn('⚠️ BREVO_SENDER_EMAIL is not set. Using fallback.');

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const contactSchema = z.object({
  name: z.string().trim().min(1, 'All fields are required.').max(120),
  email: z.string().trim().email('Invalid email address.'),
  message: z.string().trim().min(1, 'All fields are required.').max(4000),
});

router.use(contactLimiter);

router.post('/', async (req, res) => {
  const body = (req.body || {}) as { name?: unknown; email?: unknown; message?: unknown };
  if (!body.name || !body.email || !body.message) {
    return res.status(400).json({ success: false, message: 'All fields are required.' });
  }

  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid input.',
    });
  }

  if (!process.env.BREVO_API_KEY || !process.env.YOUR_RECEIVING_EMAIL) {
    return res.status(500).json({ success: false, message: 'Server email configuration error.' });
  }

  const { name, email, message } = parsed.data;
  const safeName = escapeHtml(name).replace(/[\r\n]/g, ' ');
  const safeEmail = escapeHtml(email);
  const safeMessage = escapeHtml(message).replace(/\n/g, '<br>');

  const activeBrevoClient =
    brevoClient ||
    new BrevoClient({
      apiKey: process.env.BREVO_API_KEY,
      ...(process.env.BREVO_API_BASE_URL ? { baseUrl: process.env.BREVO_API_BASE_URL } : {}),
    });

  const sender = {
    email: process.env.BREVO_SENDER_EMAIL || 'noreply@voicebox.local',
    name: 'Voicebox Anonymous Contact Form',
  };

  const receivers = [{ email: process.env.YOUR_RECEIVING_EMAIL }];

  try {
    await activeBrevoClient.transactionalEmails.sendTransacEmail({
      sender,
      to: receivers,
      subject: `New Voicebox Contact from ${name.replace(/[\r\n]/g, ' ')}`,
      htmlContent: `
        <html>
          <body style="font-family: Arial, sans-serif; color: #333;">
            <h2>New Contact Form Submission</h2>
            <p><strong>Name:</strong> ${safeName}</p>
            <p><strong>Email:</strong> <a href="mailto:${safeEmail}">${safeEmail}</a></p>
            <p><strong>Message:</strong><br>${safeMessage}</p>
            <hr>
            <small>This email was sent via the Voicebox Anonymous contact form.</small>
          </body>
        </html>
      `,
      replyTo: { email, name: name.replace(/[\r\n]/g, ' ') },
    });

    console.log(`📧 Contact email dispatched to ${process.env.YOUR_RECEIVING_EMAIL}`);
    return res.status(200).json({ success: true, message: 'Message sent successfully!' });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error('❌ Error sending email:', errMsg);
    return res.status(500).json({
      success: false,
      message: 'Failed to send message. Please try again later.',
    });
  }
});

export default router;
