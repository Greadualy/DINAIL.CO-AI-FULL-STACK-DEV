const axios = require('axios');

/**
 * Send a 6-digit OTP verification email via HTTP Email API (Resend or Brevo).
 * Falls back gracefully to console logging in development when no email provider key is configured.
 */
async function sendOtpEmail({ toEmail, recipientName, otpCode }) {
  const safeName = recipientName || 'Customer Dinail';
  const subject = `${otpCode} adalah kode verifikasi Dinail.co Anda`;
  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px; background-color: #FAF8F5; border-radius: 16px; color: #141413;">
      <h2 style="margin: 0 0 8px 0; font-size: 22px; font-weight: 700; color: #141413;">dinail.co</h2>
      <p style="margin: 0 0 20px 0; font-size: 14px; color: #6B6560;">Halo <strong>${safeName}</strong>, gunakan kode OTP berikut untuk memverifikasi alamat email Anda:</p>
      <div style="background-color: #FFFFFF; border: 1.5px solid #E5DFD7; border-radius: 14px; padding: 20px; text-align: center; margin-bottom: 20px;">
        <span style="font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #F37338;">${otpCode}</span>
      </div>
      <p style="margin: 0 0 8px 0; font-size: 13px; color: #6B6560;">Kode ini berlaku selama <strong>5 menit</strong>. Jangan bagikan kode ini kepada siapa pun.</p>
      <p style="margin: 0; font-size: 12px; color: #9A948E;">Jika Anda tidak merasa mendaftar di dinail.co, silakan abaikan email ini.</p>
    </div>
  `;

  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    const fromEmail = process.env.EMAIL_FROM || 'Dinail.co <onboarding@resend.dev>';
    await axios.post(
      'https://api.resend.com/emails',
      {
        from: fromEmail,
        to: [toEmail],
        subject,
        html: htmlContent,
      },
      {
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      }
    );
    return { sent: true, provider: 'resend' };
  }

  const brevoKey = process.env.BREVO_API_KEY;
  if (brevoKey) {
    const senderEmail = process.env.EMAIL_FROM_ADDRESS || 'noreply@dinail.co';
    const senderName = process.env.EMAIL_FROM_NAME || 'Dinail.co';
    await axios.post(
      'https://api.brevo.com/v3/smtp/email',
      {
        sender: { name: senderName, email: senderEmail },
        to: [{ email: toEmail, name: safeName }],
        subject,
        htmlContent,
      },
      {
        headers: {
          'api-key': brevoKey,
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      }
    );
    return { sent: true, provider: 'brevo' };
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('Layanan pengiriman email OTP belum dikonfigurasi di server.');
  }

  console.log(`\n[OTP Dev Mode] Kode OTP untuk ${toEmail}: ${otpCode} (berlaku 5 menit)\n`);
  return { sent: false, provider: 'dev_console' };
}

module.exports = {
  sendOtpEmail,
};
