import { env } from '../config/env.js';

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Transactional email delivery service supporting env-configured Resend API in production
 * and non-leaky console metadata logging in local development / test environments.
 */
export class EmailService {
  /**
   * Sends an email via configured provider without logging tokens or secrets.
   *
   * @param {{ to: string, subject: string, html: string, text: string, category?: string }} payload
   */
  static async sendEmail({ to, subject, html, text, category = 'transactional' }) {
    if (!to || !subject) {
      const error = new Error('Recipient email and subject are required');
      error.statusCode = 400;
      throw error;
    }

    if (env.EMAIL_PROVIDER === 'resend' && env.EMAIL_API_KEY) {
      let response;
      try {
        response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.EMAIL_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: env.EMAIL_FROM,
            to: [to],
            subject,
            html,
            text,
          }),
        });
      } catch (networkErr) {
        const error = new Error('Email delivery service is temporarily unreachable');
        error.statusCode = 502;
        error.cause = networkErr;
        throw error;
      }

      if (!response.ok) {
        const error = new Error('Failed to dispatch transactional email');
        error.statusCode = 502;
        throw error;
      }

      const data = await response.json().catch(() => ({}));
      return {
        delivered: true,
        provider: 'resend',
        messageId: data?.id || null,
      };
    }

    // Safe development/test fallback: log category & masked recipient only, NEVER raw URLs/tokens
    const [, domain = 'unknown'] = String(to).split('@');
    if (env.NODE_ENV !== 'test') {
      console.info(
        `[EmailService] Simulated '${category}' email dispatch to ***@${domain} (provider=${env.EMAIL_PROVIDER})`
      );
    }

    return {
      delivered: true,
      provider: 'console',
      simulated: true,
    };
  }

  /**
   * Dispatches a password reset link safely without throwing if non-critical mail fails in dev.
   */
  static async sendPasswordResetEmail({ to, fullName = 'Member', resetUrl }) {
    const safeName = escapeHtml(fullName);
    const safeUrl = escapeHtml(resetUrl);

    return this.sendEmail({
      to,
      category: 'password_reset',
      subject: 'Reset your Hobby Dating password',
      text: `Hi ${fullName}, use this link to reset your password (valid for 15 minutes): ${resetUrl}. If you did not request this, you can safely ignore this email.`,
      html: `<p>Hi ${safeName},</p><p>We received a request to reset your Hobby Dating password. This link is valid for <strong>15 minutes</strong>:</p><p><a href="${safeUrl}">Reset Password</a></p><p>If you did not request a password reset, no action is needed.</p>`,
    });
  }

  /**
   * Dispatches an email verification link.
   */
  static async sendVerificationEmail({ to, fullName = 'Member', verifyUrl }) {
    const safeName = escapeHtml(fullName);
    const safeUrl = escapeHtml(verifyUrl);

    return this.sendEmail({
      to,
      category: 'email_verification',
      subject: 'Verify your Hobby Dating email address',
      text: `Hi ${fullName}, verify your email address (valid for 24 hours): ${verifyUrl}`,
      html: `<p>Hi ${safeName},</p><p>Welcome to Hobby Dating! Verify your email address using the link below (valid for 24 hours):</p><p><a href="${safeUrl}">Verify Email Address</a></p>`,
    });
  }
}

export default EmailService;
