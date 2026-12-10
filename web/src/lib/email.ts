import nodemailer from 'nodemailer';
import { getPasswordResetEmailContent } from './emailTemplates/passwordReset';
import { getEmailChangeEmailContent } from './emailTemplates/emailChange';
import { getPasswordChangedEmailContent } from './emailTemplates/passwordChanged';
import { getEmailChangedEmailContent } from './emailTemplates/emailChanged';

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST ?? 'smtp.gmail.com',
  port: Number(process.env.SMTP_PORT ?? 587),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendPasswordResetEmail(
  to: string,
  otp: string,
  language: string | null,
): Promise<void> {
  const { subject, html } = getPasswordResetEmailContent(language);
  await transporter.sendMail({
    from: `"RandoMIX" <${process.env.SMTP_USER}>`,
    to,
    subject,
    html: html(otp),
  });
}

export async function sendEmailChangeVerification(
  to: string,
  otp: string,
  language: string | null,
): Promise<void> {
  const { subject, html } = getEmailChangeEmailContent(language);
  await transporter.sendMail({
    from: `"RandoMIX" <${process.env.SMTP_USER}>`,
    to,
    subject,
    html: html(otp),
  });
}

export async function sendPasswordChangedNotice(
  to: string,
  language: string | null,
): Promise<void> {
  const { subject, html } = getPasswordChangedEmailContent(language);
  await transporter.sendMail({
    from: `"RandoMIX" <${process.env.SMTP_USER}>`,
    to,
    subject,
    html: html(),
  });
}

export async function sendEmailChangedNotice(
  to: string,
  newEmail: string,
  language: string | null,
): Promise<void> {
  const { subject, html } = getEmailChangedEmailContent(language);
  await transporter.sendMail({
    from: `"RandoMIX" <${process.env.SMTP_USER}>`,
    to,
    subject,
    html: html(newEmail),
  });
}
