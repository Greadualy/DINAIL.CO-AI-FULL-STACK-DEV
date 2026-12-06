const axios = require('axios');

async function dispatchEmail({ toEmail, recipientName, subject, htmlContent, devLog }) {
  const safeName = recipientName || 'Customer Dinail';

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
    throw new Error('Layanan pengiriman email belum dikonfigurasi di server.');
  }

  console.log(devLog);
  return { sent: false, provider: 'dev_console' };
}

/**
 * Send a 6-digit OTP verification email via HTTP Email API (Resend or Brevo).
 * Falls back gracefully to console logging in development when no email provider key is configured.
 */
async function sendOtpEmail({ toEmail, recipientName, otpCode }) {
  const safeName = recipientName || 'Customer Dinail';
  const subject = `${otpCode} adalah kode verifikasi Dinail.co Anda`;
  const digitCellStyle =
    'width: 40px; height: 48px; background-color: #F5EFEA; border-radius: 10px; font-size: 22px; font-weight: 700; color: #6D1A0E; text-align: center; vertical-align: middle; font-family: -apple-system, BlinkMacSystemFont, \'Segoe UI\', Roboto, sans-serif;';
  const digits = String(otpCode || '').padStart(6, '0').slice(0, 6).split('');

  const htmlContent = `
    <div style="background-color: #FAF5F0; padding: 36px 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
      <div style="max-width: 440px; margin: 0 auto; background-color: #FFFFFF; border-radius: 20px; padding: 36px 28px; text-align: center; box-shadow: 0 4px 20px rgba(109, 26, 14, 0.06);">
        <h2 style="margin: 0 0 18px 0; font-size: 22px; font-weight: 700; color: #6D1A0E; letter-spacing: -0.02em;">dinail&#8203;.co</h2>
        <p style="margin: 0 0 26px 0; font-size: 14px; line-height: 1.6; color: #3D3834;">
          Halo <strong style="color: #141413;">${safeName}</strong>, masukkan kode verifikasi berikut untuk melanjutkan pendaftaran akun Anda.
        </p>

        <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin: 0 auto 24px auto;">
          <tr>
            <td style="${digitCellStyle}">${digits[0]}</td>
            <td style="width: 8px;"></td>
            <td style="${digitCellStyle}">${digits[1]}</td>
            <td style="width: 8px;"></td>
            <td style="${digitCellStyle}">${digits[2]}</td>
            <td style="width: 18px;"></td>
            <td style="${digitCellStyle}">${digits[3]}</td>
            <td style="width: 8px;"></td>
            <td style="${digitCellStyle}">${digits[4]}</td>
            <td style="width: 8px;"></td>
            <td style="${digitCellStyle}">${digits[5]}</td>
          </tr>
        </table>

        <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" width="100%" style="max-width: 320px; margin: 0 auto 22px auto;">
          <tr>
            <td align="center" style="background-color: #6D1A0E; border-radius: 10px; padding: 13px 20px; color: #FFFFFF; font-size: 14px; font-weight: 600;">
              <span style="display: inline-block; vertical-align: middle; margin-right: 6px; font-size: 15px;">&#10064;</span>
              <span style="vertical-align: middle;">Salin Kode OTP</span>
            </td>
          </tr>
        </table>

        <p style="margin: 0; font-size: 12px; line-height: 1.6; color: #78716C;">
          Kode ini berlaku selama 5 menit dan bersifat rahasia.<br />
          Abaikan email ini jika Anda tidak merasa mendaftar di <span style="color: #9A3412; font-weight: 600;">dinail&#8203;.co</span>.
        </p>
      </div>
    </div>
  `;

  return dispatchEmail({
    toEmail,
    recipientName: safeName,
    subject,
    htmlContent,
    devLog: `\n[OTP Dev Mode] Kode OTP untuk ${toEmail}: ${otpCode} (berlaku 5 menit)\n`,
  });
}

/**
 * Send a styled password reset email containing a clickable redirect button.
 */
async function sendPasswordResetEmail({ toEmail, recipientName, resetLink }) {
  const safeName = recipientName || 'Customer Dinail';
  const subject = 'Atur Ulang Kata Sandi Akun Dinail.co Anda';

  const htmlContent = `
    <div style="background-color: #FAF5F0; padding: 36px 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
      <div style="max-width: 440px; margin: 0 auto; background-color: #FFFFFF; border-radius: 20px; padding: 36px 28px; text-align: center; box-shadow: 0 4px 20px rgba(109, 26, 14, 0.06);">
        <h2 style="margin: 0 0 18px 0; font-size: 22px; font-weight: 700; color: #6D1A0E; letter-spacing: -0.02em;">dinail&#8203;.co</h2>
        <p style="margin: 0 0 24px 0; font-size: 14px; line-height: 1.6; color: #3D3834;">
          Halo <strong style="color: #141413;">${safeName}</strong>, kami menerima permintaan untuk mengatur ulang kata sandi akun Anda. Klik tombol di bawah ini untuk membuat kata sandi baru.
        </p>

        <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" width="100%" style="max-width: 320px; margin: 0 auto 24px auto;">
          <tr>
            <td align="center" style="background-color: #6D1A0E; border-radius: 10px;">
              <a href="${resetLink}" target="_blank" rel="noopener noreferrer" style="display: block; padding: 14px 20px; color: #FFFFFF; font-size: 14px; font-weight: 600; text-decoration: none;">
                Atur Ulang Kata Sandi
              </a>
            </td>
          </tr>
        </table>

        <p style="margin: 0 0 12px 0; font-size: 12px; line-height: 1.6; color: #78716C;">
          Tautan ini bersifat rahasia dan hanya berlaku sementara. Jika Anda tidak meminta pengaturan ulang kata sandi, abaikan email ini.
        </p>
        <p style="margin: 0; font-size: 11px; line-height: 1.5; color: #A8A29E; word-break: break-all;">
          Atau salin tautan ini ke browser:<br />
          <a href="${resetLink}" target="_blank" rel="noopener noreferrer" style="color: #9A3412;">${resetLink}</a>
        </p>
      </div>
    </div>
  `;

  return dispatchEmail({
    toEmail,
    recipientName: safeName,
    subject,
    htmlContent,
    devLog: `\n[Reset Password Dev Mode] Link untuk ${toEmail}: ${resetLink}\n`,
  });
}

module.exports = {
  sendOtpEmail,
  sendPasswordResetEmail,
};
