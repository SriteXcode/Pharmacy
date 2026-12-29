import nodemailer from "nodemailer";

export interface EmailSendResult {
  sent: boolean;
  skippedReason?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getSmtpConfig() {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const rawPass = process.env.SMTP_PASS || "";
  const pass = host?.toLowerCase().includes("gmail")
    ? rawPass.replace(/\s+/g, "")
    : rawPass.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === "true";
  const from = process.env.SMTP_FROM || user;

  if (!host || !user || !pass) {
    return null;
  }

  return { host, user, pass, port, secure, from };
}

/** Sends a single transactional email via configured SMTP credentials. */
export async function sendTransactionalEmail(input: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<EmailSendResult> {
  const smtp = getSmtpConfig();
  if (!smtp) {
    return { sent: false, skippedReason: "SMTP not configured" };
  }

  const recipient = input.to.trim();
  if (!recipient) {
    return { sent: false, skippedReason: "Missing recipient email" };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: { user: smtp.user, pass: smtp.pass },
    });

    await transporter.sendMail({
      from: smtp.from,
      to: recipient,
      subject: input.subject,
      text: input.text,
      html: input.html,
    });

    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      skippedReason: err instanceof Error ? err.message : "Email send failed",
    };
  }
}

/** Sends a welcome email thanking the registrant and sharing their login credentials. */
export async function sendWelcomeRegistrationEmail(input: {
  to: string;
  recipientName: string;
  storeName: string;
  publicUrl: string;
  dashboardUrl: string;
  loginEmail: string;
  password: string;
  roleLabel?: string;
  isTrial?: boolean;
}): Promise<EmailSendResult> {
  const brandName = process.env.NEXT_PUBLIC_BRAND_NAME || "DigitalPharmacy";
  const roleText = input.roleLabel || "Store Owner";
  const trialNote = input.isTrial
    ? "Your private trial preview website is now live."
    : "Your pharmacy compliance portal is now registered and ready.";

  const subject = `Thank You for Choosing ${brandName} — Your ${input.storeName} Login Credentials`;

  const text = [
    `Dear ${input.recipientName || "Partner"},`,
    ``,
    `Thank you for choosing ${brandName}!`,
    trialNote,
    ``,
    `Store: ${input.storeName}`,
    `Role: ${roleText}`,
    `Public Store URL: ${input.publicUrl}`,
    `Dashboard Login URL: ${input.dashboardUrl}`,
    ``,
    `Your Login Credentials:`,
    `Email: ${input.loginEmail}`,
    `Password: ${input.password}`,
    ``,
    `For security, please sign in and change your password from "My Profile" (email OTP verification enabled).`,
    ``,
    `Need help? WhatsApp/Call +91 8299821825 or email riteshg0fficial@gmail.com.`,
  ].join("\n");

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:580px;margin:auto;padding:24px;border:1px solid #e2e8f0;border-radius:14px;background:#ffffff;color:#0f172a;">
      <div style="background:#f7fee7;border:1px solid #bbf7d0;border-radius:10px;padding:16px;margin-bottom:18px;">
        <p style="margin:0;font-size:12px;font-weight:700;color:#15803d;text-transform:uppercase;letter-spacing:0.5px;">Welcome to ${escapeHtml(brandName)}</p>
        <h2 style="margin:6px 0 4px;font-size:20px;color:#0d2709;">Thank You for Choosing Us!</h2>
        <p style="margin:0;font-size:13px;color:#334155;">${escapeHtml(trialNote)}</p>
      </div>

      <p style="font-size:14px;margin:0 0 14px;">Hello <strong>${escapeHtml(input.recipientName || "Partner")}</strong>,</p>
      <p style="font-size:13px;line-height:1.5;color:#334155;margin:0 0 16px;">
        Your account for <strong>${escapeHtml(input.storeName)}</strong> (${escapeHtml(roleText)}) has been created. Keep the login credentials below safe:
      </p>

      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px 16px;margin-bottom:16px;font-size:13px;">
        <p style="margin:0 0 6px;"><strong>Dashboard Login URL:</strong> <a href="${escapeHtml(input.dashboardUrl)}" style="color:#0f766e;">${escapeHtml(input.dashboardUrl)}</a></p>
        <p style="margin:0 0 6px;"><strong>Public Website:</strong> <a href="${escapeHtml(input.publicUrl)}" style="color:#0f766e;">${escapeHtml(input.publicUrl)}</a></p>
        <p style="margin:0 0 6px;"><strong>Login Email:</strong> <span style="font-family:monospace;">${escapeHtml(input.loginEmail)}</span></p>
        <p style="margin:0;"><strong>Password:</strong> <span style="font-family:monospace;background:#ffffff;padding:2px 6px;border:1px solid #cbd5e1;border-radius:4px;">${escapeHtml(input.password)}</span></p>
      </div>

      <p style="font-size:12px;color:#475569;margin:0 0 16px;">
        Tip: You can update your password anytime from <strong>My Profile</strong> inside your dashboard using email OTP verification.
      </p>

      <a href="${escapeHtml(input.dashboardUrl)}" style="display:inline-block;background:#143310;color:#ffffff;padding:11px 20px;border-radius:8px;text-decoration:none;font-weight:bold;font-size:13px;">
        Open Dashboard &amp; Sign In
      </a>

      <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0 12px;" />
      <p style="font-size:11px;color:#64748b;margin:0;">Support: +91 8299821825 • riteshg0fficial@gmail.com</p>
    </div>
  `;

  return sendTransactionalEmail({
    to: input.to,
    subject,
    text,
    html,
  });
}

/** Sends a 6-digit OTP to verify a password change request. */
export async function sendPasswordChangeOtpEmail(input: {
  to: string;
  recipientName: string;
  otp: string;
  expiresMinutes?: number;
}): Promise<EmailSendResult> {
  const brandName = process.env.NEXT_PUBLIC_BRAND_NAME || "DigitalPharmacy";
  const ttl = input.expiresMinutes ?? 10;
  const subject = `${brandName} Password Change Verification OTP: ${input.otp}`;

  const text = [
    `Hello ${input.recipientName || "User"},`,
    ``,
    `Your OTP to verify your password change on ${brandName} is: ${input.otp}`,
    `This OTP expires in ${ttl} minutes. Do not share this code with anyone.`,
    ``,
    `If you did not request a password change, please ignore this email or contact support.`,
  ].join("\n");

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;border:1px solid #e2e8f0;border-radius:14px;background:#ffffff;color:#0f172a;">
      <p style="margin:0 0 6px;font-size:12px;font-weight:700;color:#0f766e;text-transform:uppercase;">${escapeHtml(brandName)} Security</p>
      <h2 style="margin:0 0 12px;font-size:18px;color:#0f172a;">Password Change Verification OTP</h2>
      <p style="font-size:13px;color:#334155;margin:0 0 14px;">
        Hello <strong>${escapeHtml(input.recipientName || "User")}</strong>, enter the verification code below to confirm your password change:
      </p>
      <div style="text-align:center;background:#f7fee7;border:1px solid #bbf7d0;border-radius:12px;padding:16px;margin-bottom:16px;">
        <span style="font-family:monospace;font-size:28px;font-weight:900;letter-spacing:6px;color:#143310;">${escapeHtml(input.otp)}</span>
      </div>
      <p style="font-size:12px;color:#475569;margin:0;">
        Valid for <strong>${ttl} minutes</strong>. Never share this OTP with anyone. If you did not initiate this request, you can safely ignore this message.
      </p>
    </div>
  `;

  return sendTransactionalEmail({
    to: input.to,
    subject,
    text,
    html,
  });
}
