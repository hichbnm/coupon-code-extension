import nodemailer from 'nodemailer';
import config from '../config';

export async function sendEmail(to: string, html: string, subject: string) {
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    host: 'smtp.gmail.net',
    port: 465,
    secure: true,
    auth: {
      user: config.extension_sending_email,
      pass: config.extension_email_app_pass,
    },
  });

  try {
    await transporter.sendMail({
      from: `<${config.extension_sending_email}>`,
      to,
      subject,
      html,
    });
  } catch (error) {
    console.log('Email send error');
  }
}
