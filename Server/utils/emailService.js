import nodemailer from "nodemailer";

/**
 * Create a reusable transporter using env variables.
 * Supports Gmail (SMTP) or any SMTP provider.
 */
const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: parseInt(process.env.SMTP_PORT || "587"),
    secure: process.env.SMTP_SECURE === "true", // true for 465, false for 587
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
};

const FROM_NAME = process.env.EMAIL_FROM_NAME || "TrackMyBus Platform";
const FROM_EMAIL = process.env.SMTP_USER || "noreply@trackmybus.com";
const FROM = `"${FROM_NAME}" <${FROM_EMAIL}>`;

/**
 * Send Service Provider Approval Email
 */
export const sendApprovalEmail = async ({ toEmail, toName, companyName }) => {
  const transporter = createTransporter();

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <style>
        body { font-family: 'Segoe UI', Arial, sans-serif; background: #0f172a; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 40px auto; background: #1e293b; border-radius: 16px; overflow: hidden; border: 1px solid #334155; }
        .header { background: linear-gradient(135deg, #10b981, #14b8a6); padding: 32px 40px; text-align: center; }
        .header h1 { color: #fff; margin: 0; font-size: 24px; letter-spacing: -0.5px; }
        .header p { color: rgba(255,255,255,0.85); margin: 8px 0 0; font-size: 14px; }
        .body { padding: 32px 40px; color: #cbd5e1; }
        .body h2 { color: #f1f5f9; font-size: 20px; margin-top: 0; }
        .body p { font-size: 15px; line-height: 1.6; margin: 12px 0; }
        .badge { display: inline-block; background: #064e3b; color: #34d399; border: 1px solid #059669; border-radius: 999px; padding: 4px 14px; font-size: 12px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; margin-bottom: 20px; }
        .cta { display: inline-block; margin-top: 20px; background: linear-gradient(135deg, #10b981, #14b8a6); color: #fff !important; text-decoration: none; padding: 12px 28px; border-radius: 10px; font-weight: 600; font-size: 15px; }
        .footer { background: #0f172a; padding: 20px 40px; text-align: center; color: #475569; font-size: 12px; }
        .divider { border: none; border-top: 1px solid #334155; margin: 24px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🚌 TrackMyBus</h1>
          <p>Service Provider Platform</p>
        </div>
        <div class="body">
          <span class="badge">✅ Application Approved</span>
          <h2>Congratulations, ${toName}!</h2>
          <p>We're thrilled to inform you that your Service Provider application for <strong style="color:#34d399">${companyName}</strong> has been reviewed and <strong>approved</strong> by our platform team.</p>
          <p>You can now log in to the TrackMyBus Edge dashboard and begin managing your fleet, registering buses, and onboarding staff.</p>
          <hr class="divider" />
          <p><strong>What's next?</strong></p>
          <ul style="color:#94a3b8; padding-left:20px;">
            <li>Log in to your Service Provider account</li>
            <li>Complete your company profile</li>
            <li>Register your fleet buses</li>
            <li>Add drivers and conductors</li>
          </ul>
          <a href="${process.env.PROVIDER_PORTAL_URL || "http://localhost:5173"}" class="cta">Log in to Dashboard →</a>
        </div>
        <div class="footer">
          <p>This is an automated message from TrackMyBus Platform. Please do not reply directly to this email.</p>
          <p>© ${new Date().getFullYear()} TrackMyBus. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  await transporter.sendMail({
    from: FROM,
    to: toEmail,
    subject: `✅ Your Service Provider Application Has Been Approved — ${companyName}`,
    html,
  });
};

/**
 * Send Service Provider Rejection Email
 */
export const sendRejectionEmail = async ({ toEmail, toName, companyName, reason }) => {
  const transporter = createTransporter();

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <style>
        body { font-family: 'Segoe UI', Arial, sans-serif; background: #0f172a; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 40px auto; background: #1e293b; border-radius: 16px; overflow: hidden; border: 1px solid #334155; }
        .header { background: linear-gradient(135deg, #ef4444, #f97316); padding: 32px 40px; text-align: center; }
        .header h1 { color: #fff; margin: 0; font-size: 24px; }
        .header p { color: rgba(255,255,255,0.85); margin: 8px 0 0; font-size: 14px; }
        .body { padding: 32px 40px; color: #cbd5e1; }
        .body h2 { color: #f1f5f9; font-size: 20px; margin-top: 0; }
        .body p { font-size: 15px; line-height: 1.6; margin: 12px 0; }
        .badge { display: inline-block; background: #450a0a; color: #f87171; border: 1px solid #dc2626; border-radius: 999px; padding: 4px 14px; font-size: 12px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; margin-bottom: 20px; }
        .reason-box { background: #0f172a; border-left: 4px solid #ef4444; border-radius: 8px; padding: 16px 20px; margin: 20px 0; color: #fca5a5; font-size: 14px; line-height: 1.6; }
        .footer { background: #0f172a; padding: 20px 40px; text-align: center; color: #475569; font-size: 12px; }
        .divider { border: none; border-top: 1px solid #334155; margin: 24px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🚌 TrackMyBus</h1>
          <p>Service Provider Platform</p>
        </div>
        <div class="body">
          <span class="badge">❌ Application Rejected</span>
          <h2>Dear ${toName},</h2>
          <p>Thank you for applying to become a Service Provider on TrackMyBus. After careful review, we regret to inform you that your application for <strong style="color:#f87171">${companyName}</strong> has not been approved at this time.</p>
          <p><strong>Reason for rejection:</strong></p>
          <div class="reason-box">${reason || "No specific reason was provided."}</div>
          <hr class="divider" />
          <p>If you believe this decision was made in error, or if you'd like to address the concerns above, you may resubmit your application after making the necessary corrections, or contact our support team for further assistance.</p>
          <p style="color:#94a3b8; font-size:13px;">We appreciate your interest in the TrackMyBus platform.</p>
        </div>
        <div class="footer">
          <p>This is an automated message from TrackMyBus Platform. Please do not reply directly to this email.</p>
          <p>© ${new Date().getFullYear()} TrackMyBus. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  await transporter.sendMail({
    from: FROM,
    to: toEmail,
    subject: `Application Update for ${companyName} — TrackMyBus`,
    html,
  });
};

/**
 * Send a custom direct message email (admin/HR → applicant)
 */
export const sendDirectEmail = async ({ toEmail, toName, subject, message, senderName }) => {
  const transporter = createTransporter();

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <style>
        body { font-family: 'Segoe UI', Arial, sans-serif; background: #0f172a; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 40px auto; background: #1e293b; border-radius: 16px; overflow: hidden; border: 1px solid #334155; }
        .header { background: linear-gradient(135deg, #6366f1, #8b5cf6); padding: 32px 40px; text-align: center; }
        .header h1 { color: #fff; margin: 0; font-size: 24px; }
        .header p { color: rgba(255,255,255,0.85); margin: 8px 0 0; font-size: 14px; }
        .body { padding: 32px 40px; color: #cbd5e1; }
        .body h2 { color: #f1f5f9; font-size: 20px; margin-top: 0; }
        .body p { font-size: 15px; line-height: 1.6; margin: 12px 0; }
        .badge { display: inline-block; background: #1e1b4b; color: #a5b4fc; border: 1px solid #4f46e5; border-radius: 999px; padding: 4px 14px; font-size: 12px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; margin-bottom: 20px; }
        .message-box { background: #0f172a; border-left: 4px solid #6366f1; border-radius: 8px; padding: 16px 20px; margin: 20px 0; color: #e2e8f0; font-size: 15px; line-height: 1.8; white-space: pre-wrap; }
        .sender { margin-top: 24px; color: #94a3b8; font-size: 13px; }
        .footer { background: #0f172a; padding: 20px 40px; text-align: center; color: #475569; font-size: 12px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🚌 TrackMyBus</h1>
          <p>Service Provider Platform</p>
        </div>
        <div class="body">
          <span class="badge">📩 Message from Platform</span>
          <h2>Hello, ${toName}!</h2>
          <p>You have received a message from the TrackMyBus platform team regarding your Service Provider application.</p>
          <div class="message-box">${message}</div>
          <p class="sender">— ${senderName || "TrackMyBus Platform Team"}</p>
        </div>
        <div class="footer">
          <p>This is a direct message sent via TrackMyBus Platform. Please do not reply to this email.</p>
          <p>© ${new Date().getFullYear()} TrackMyBus. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  await transporter.sendMail({
    from: FROM,
    to: toEmail,
    subject: subject || "Message from TrackMyBus Platform",
    html,
  });
};

/**
 * Send Bus Document Expiry / Renewal Reminder Email (Admin/HR -> Service Provider)
 */
export const sendBusDocumentExpiryEmail = async ({
  toEmail,
  toName,
  busNumber,
  busName,
  documentName,
  expiryDate,
  daysRemaining,
  senderName,
}) => {
  const transporter = createTransporter();

  const formattedExpiry = new Date(expiryDate).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const isExpired = daysRemaining < 0;
  const urgencyText = isExpired
    ? `EXPIRED ${Math.abs(daysRemaining)} day(s) ago`
    : daysRemaining === 0
    ? "EXPIRES TODAY"
    : `Expires in ${daysRemaining} day(s)`;

  const badgeBg = isExpired ? "#450a0a" : "#451a03";
  const badgeColor = isExpired ? "#f87171" : "#fbbf24";
  const badgeBorder = isExpired ? "#dc2626" : "#d97706";

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <style>
        body { font-family: 'Segoe UI', Arial, sans-serif; background: #0f172a; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 40px auto; background: #1e293b; border-radius: 16px; overflow: hidden; border: 1px solid #334155; }
        .header { background: linear-gradient(135deg, #f59e0b, #ea580c); padding: 32px 40px; text-align: center; }
        .header h1 { color: #fff; margin: 0; font-size: 24px; }
        .header p { color: rgba(255,255,255,0.9); margin: 8px 0 0; font-size: 14px; }
        .body { padding: 32px 40px; color: #cbd5e1; }
        .body h2 { color: #f1f5f9; font-size: 20px; margin-top: 0; }
        .body p { font-size: 15px; line-height: 1.6; margin: 12px 0; }
        .badge { display: inline-block; background: ${badgeBg}; color: ${badgeColor}; border: 1px solid ${badgeBorder}; border-radius: 999px; padding: 4px 14px; font-size: 12px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; margin-bottom: 20px; }
        .details-box { background: #0f172a; border: 1px solid #334155; border-left: 4px solid #f59e0b; border-radius: 10px; padding: 18px 20px; margin: 20px 0; }
        .detail-row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #1e293b; font-size: 14px; }
        .detail-row:last-child { border-bottom: none; }
        .label { color: #94a3b8; }
        .value { color: #f8fafc; font-weight: 600; }
        .cta { display: inline-block; margin-top: 18px; background: linear-gradient(135deg, #f59e0b, #ea580c); color: #fff !important; text-decoration: none; padding: 12px 26px; border-radius: 10px; font-weight: 600; font-size: 14px; }
        .footer { background: #0f172a; padding: 20px 40px; text-align: center; color: #475569; font-size: 12px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🚌 TrackMyBus</h1>
          <p>Vehicle Compliance & Document Renewal Reminder</p>
        </div>
        <div class="body">
          <span class="badge">${isExpired ? "🚨 Document Expired" : "⚠️ Document Expiring Soon"}</span>
          <h2>Hello, ${toName || "Service Provider"}!</h2>
          <p>This is a compliance reminder regarding a vehicle document for your registered bus that requires immediate renewal attention.</p>
          <div class="details-box">
            <div class="detail-row">
              <span class="label">Bus Number:&nbsp;</span>
              <span class="value">${busNumber}${busName ? ` (${busName})` : ""}</span>
            </div>
            <div class="detail-row">
              <span class="label">Document Name:&nbsp;</span>
              <span class="value">${documentName}</span>
            </div>
            <div class="detail-row">
              <span class="label">Expiry Date:&nbsp;</span>
              <span class="value" style="color:${badgeColor}">${formattedExpiry}</span>
            </div>
            <div class="detail-row">
              <span class="label">Status:&nbsp;</span>
              <span class="value" style="color:${badgeColor}">${urgencyText}</span>
            </div>
          </div>
          <p>Please renew your <strong>${documentName}</strong> before expiration and keep your fleet compliance up to date to avoid uninterrupted service disruptions.</p>
          <a href="${process.env.PROVIDER_PORTAL_URL || "http://localhost:5173"}/dashboard/buses" class="cta">View Fleet Documents →</a>
          <p style="margin-top:24px; color:#94a3b8; font-size:13px;">Sent by ${senderName || "TrackMyBus Compliance Team"}</p>
        </div>
        <div class="footer">
          <p>TrackMyBus Platform Compliance Notification</p>
          <p>© ${new Date().getFullYear()} TrackMyBus. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  await transporter.sendMail({
    from: FROM,
    to: toEmail,
    subject: `${isExpired ? "🚨 Expired" : "⚠️ Expiring Soon"}: ${documentName} for Bus ${busNumber} — Renewal Reminder`,
    html,
  });
};

/**
 * Send Bus Registration Request Decision Email (Approved / Rejected)
 */
export const sendBusReviewDecisionEmail = async ({
  toEmail,
  toName,
  busNumber,
  busName,
  decision,
  reason,
  customMessage,
  reviewerName,
}) => {
  const transporter = createTransporter();
  const isApproved = decision === "approved";

  const customMessageHtml =
    customMessage && customMessage.trim()
      ? `<div style="background:#0f172a; border-left:4px solid #6366f1; border-radius:8px; padding:14px 18px; margin:16px 0; color:#e2e8f0; font-size:14px; line-height:1.7; white-space:pre-wrap;">
           <strong style="color:#a5b4fc; display:block; margin-bottom:6px;">Message from ${
             reviewerName || "Platform Reviewer"
           }:</strong>
           ${customMessage.trim()}
         </div>`
      : "";

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <style>
        body { font-family: 'Segoe UI', Arial, sans-serif; background: #0f172a; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 40px auto; background: #1e293b; border-radius: 16px; overflow: hidden; border: 1px solid #334155; }
        .header { background: ${isApproved ? "linear-gradient(135deg, #10b981, #14b8a6)" : "linear-gradient(135deg, #ef4444, #f97316)"}; padding: 32px 40px; text-align: center; }
        .header h1 { color: #fff; margin: 0; font-size: 24px; }
        .header p { color: rgba(255,255,255,0.9); margin: 8px 0 0; font-size: 14px; }
        .body { padding: 32px 40px; color: #cbd5e1; }
        .body h2 { color: #f1f5f9; font-size: 20px; margin-top: 0; }
        .body p { font-size: 15px; line-height: 1.6; margin: 12px 0; }
        .reason-box { background: #0f172a; border-left: 4px solid #ef4444; border-radius: 8px; padding: 14px 18px; margin: 16px 0; color: #fca5a5; font-size: 14px; }
        .footer { background: #0f172a; padding: 20px 40px; text-align: center; color: #475569; font-size: 12px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🚌 TrackMyBus</h1>
          <p>Bus Registration Verification Update</p>
        </div>
        <div class="body">
          <h2>Hello, ${toName || "Service Provider"}!</h2>
          ${
            isApproved
              ? `<p>Your bus registration request for <strong style="color:#34d399">${busNumber}${
                  busName ? ` (${busName})` : ""
                }</strong> has been <strong>approved</strong>! All submitted vehicle compliance documents are verified and tracked.</p>`
              : `<p>Your bus registration request for <strong style="color:#f87171">${busNumber}${
                  busName ? ` (${busName})` : ""
                }</strong> was not approved at this time.</p>
                 <div class="reason-box"><strong>Reason:</strong> ${reason || "Requirements not met."}</div>`
          }
          ${customMessageHtml}
        </div>
        <div class="footer">
          <p>© ${new Date().getFullYear()} TrackMyBus. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  await transporter.sendMail({
    from: FROM,
    to: toEmail,
    subject: isApproved
      ? `✅ Bus ${busNumber} Approved & Registered — TrackMyBus`
      : `❌ Bus ${busNumber} Registration Rejected — TrackMyBus`,
    html,
  });
};

