import axios from 'axios';
import nodemailer from 'nodemailer';

export interface RuntimeChannelConfig {
  integrationModel: 'OWN' | 'SHARED';
  providerName: string;
  senderConfig: Record<string, unknown>;
  secrets: Record<string, unknown>;
}

export async function dispatchEmailViaProvider(
  runtime: RuntimeChannelConfig,
  msg: { to: string; subject: string; htmlBody: string; textBody: string }
): Promise<{ providerMessageId: string; provider: string }> {
  const senderName = String(runtime.senderConfig.senderName || 'WebPilot Notifications');
  const senderEmail = String(runtime.senderConfig.senderEmail || '');
  const replyTo = runtime.senderConfig.replyTo ? String(runtime.senderConfig.replyTo) : undefined;

  if (!senderEmail) {
    throw new Error('Sender Email is required for email delivery.');
  }

  if (runtime.providerName === 'RESEND') {
    const apiKey = String(runtime.secrets.apiKey || '');
    if (!apiKey) throw new Error('Resend API key missing.');

    const res = await axios.post(
      'https://api.resend.com/emails',
      {
        from: `${senderName} <${senderEmail}>`,
        to: [msg.to],
        reply_to: replyTo,
        subject: msg.subject,
        html: msg.htmlBody,
        text: msg.textBody,
      },
      {
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        timeout: 15000,
      }
    );

    return {
      providerMessageId: String(res.data?.id || `resend_${Date.now()}`),
      provider: 'RESEND',
    };
  }

  // SMTP / Amazon SES SMTP
  const host = String(runtime.senderConfig.smtpHost || runtime.secrets.smtpHost || '');
  const port = Number(runtime.senderConfig.smtpPort || 587);
  const user = String(runtime.secrets.smtpUser || runtime.secrets.accessKeyId || '');
  const pass = String(runtime.secrets.smtpPass || runtime.secrets.secretAccessKey || '');
  if (!host || !user || !pass) {
    throw new Error('SMTP/SES host, username, and password are required.');
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  const info = await transporter.sendMail({
    from: `"${senderName}" <${senderEmail}>`,
    to: msg.to,
    replyTo,
    subject: msg.subject,
    text: msg.textBody,
    html: msg.htmlBody,
  });

  return {
    providerMessageId: info.messageId || `smtp_${Date.now()}`,
    provider: runtime.providerName || 'SMTP',
  };
}

export async function dispatchSmsViaProvider(
  runtime: RuntimeChannelConfig,
  msg: { to: string; body: string; dltTemplateId?: string | null }
): Promise<{ providerMessageId: string; provider: string }> {
  if (runtime.providerName === 'TWILIO') {
    const sid = String(runtime.secrets.accountSid || '');
    const token = String(runtime.secrets.authToken || '');
    const fromNumber = String(runtime.senderConfig.senderId || runtime.senderConfig.fromNumber || '');
    if (!sid || !token || !fromNumber) {
      throw new Error('Twilio Account SID, Auth Token, and From Number are required.');
    }

    const auth = Buffer.from(`${sid}:${token}`).toString('base64');
    const params = new URLSearchParams({
      To: msg.to,
      From: fromNumber,
      Body: msg.body,
    });

    const res = await axios.post(
      `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
      params.toString(),
      {
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        timeout: 15000,
      }
    );

    return {
      providerMessageId: String(res.data?.sid || `twilio_${Date.now()}`),
      provider: 'TWILIO',
    };
  }

  // MSG91 (Indian DLT compliant API v5 / SMS)
  const authKey = String(runtime.secrets.authKey || runtime.secrets.apiKey || '');
  const senderId = String(runtime.senderConfig.senderId || '');
  const dltEntityId = String(runtime.senderConfig.dltEntityId || '');
  if (!authKey || !senderId) {
    throw new Error('MSG91 Auth Key and approved Sender ID are required.');
  }

  const res = await axios.post(
    'https://api.msg91.com/api/v2/sendsms',
    {
      sender: senderId,
      route: '4',
      country: String(runtime.senderConfig.countryCode || '91'),
      DLT_TE_ID: msg.dltTemplateId || undefined,
      PE_ID: dltEntityId || undefined,
      sms: [{ message: msg.body, to: [msg.to.replace(/^\+/, '')] }],
    },
    {
      headers: { authkey: authKey, 'Content-Type': 'application/json' },
      timeout: 15000,
    }
  );

  return {
    providerMessageId: String(res.data?.message || res.data?.request_id || `msg91_${Date.now()}`),
    provider: 'MSG91',
  };
}

export async function dispatchWhatsAppViaMeta(
  runtime: RuntimeChannelConfig,
  msg: {
    toPhone: string;
    templateName?: string | null;
    languageCode?: string | null;
    textBody: string;
    templateParams?: string[];
    isWithin24hWindow: boolean;
  }
): Promise<{ providerMessageId: string; provider: string }> {
  const phoneNumberId = String(runtime.senderConfig.phoneNumberId || '');
  const accessToken = String(runtime.secrets.accessToken || '');
  if (!phoneNumberId || !accessToken) {
    throw new Error('Meta WhatsApp Phone Number ID and Access Token are required.');
  }

  const cleanPhone = msg.toPhone.replace(/[^\d]/g, '');
  let payload: Record<string, unknown>;

  if (msg.templateName) {
    const components =
      msg.templateParams && msg.templateParams.length > 0
        ? [
            {
              type: 'body',
              parameters: msg.templateParams.map((p) => ({ type: 'text', text: p })),
            },
          ]
        : undefined;

    payload = {
      messaging_product: 'whatsapp',
      to: cleanPhone,
      type: 'template',
      template: {
        name: msg.templateName,
        language: { code: msg.languageCode || 'en_US' },
        ...(components ? { components } : {}),
      },
    };
  } else {
    if (!msg.isWithin24hWindow) {
      throw new Error(
        'WhatsApp policy restriction: free-form text messages can only be sent within 24 hours of a customer reply. Use an approved Meta Template instead.'
      );
    }
    payload = {
      messaging_product: 'whatsapp',
      to: cleanPhone,
      type: 'text',
      text: { body: msg.textBody },
    };
  }

  const res = await axios.post(
    `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`,
    payload,
    {
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      timeout: 15000,
    }
  );

  const metaId = res.data?.messages?.[0]?.id;
  return {
    providerMessageId: String(metaId || `wamid_${Date.now()}`),
    provider: 'WHATSAPP_CLOUD',
  };
}

export async function dispatchPushViaFcm(
  runtime: RuntimeChannelConfig,
  msg: { deviceToken: string; title: string; body: string; data?: Record<string, string> }
): Promise<{ providerMessageId: string; provider: string }> {
  const projectId = String(runtime.senderConfig.firebaseProjectId || '');
  const bearerOrKey = String(runtime.secrets.fcmServerKey || runtime.secrets.oauthAccessToken || '');

  if (!bearerOrKey) {
    throw new Error('Firebase Cloud Messaging credentials are missing.');
  }

  if (projectId && runtime.secrets.oauthAccessToken) {
    const res = await axios.post(
      `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`,
      {
        message: {
          token: msg.deviceToken,
          notification: { title: msg.title, body: msg.body },
          data: msg.data || {},
        },
      },
      {
        headers: { Authorization: `Bearer ${bearerOrKey}`, 'Content-Type': 'application/json' },
        timeout: 15000,
      }
    );
    return {
      providerMessageId: String(res.data?.name || `fcmv1_${Date.now()}`),
      provider: 'FCM',
    };
  }

  const res = await axios.post(
    'https://fcm.googleapis.com/fcm/send',
    {
      to: msg.deviceToken,
      notification: { title: msg.title, body: msg.body },
      data: msg.data || {},
    },
    {
      headers: { Authorization: `key=${bearerOrKey}`, 'Content-Type': 'application/json' },
      timeout: 15000,
    }
  );

  return {
    providerMessageId: String(res.data?.results?.[0]?.message_id || `fcm_${Date.now()}`),
    provider: 'FCM',
  };
}
