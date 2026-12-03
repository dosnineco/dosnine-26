import { sendBrevoEmail } from '@/lib/serviceRequestAllocation';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function notifyAdmins(db, { subject, details }) {
  const { data: admins, error } = await db
    .from('users')
    .select('email')
    .eq('role', 'admin')
    .not('email', 'is', null);
  if (error) throw error;

  const configuredRecipients = [
    process.env.ADMIN_NOTIFICATION_EMAIL,
    process.env.ADMIN_EMAIL,
  ]
    .filter(Boolean)
    .flatMap((value) => value.split(/[;,]/));
  const recipients = [...new Set([
    ...configuredRecipients,
    ...(admins || []).map((admin) => admin.email),
  ].map((email) => String(email || '').trim().toLowerCase()).filter(Boolean))];

  if (!recipients.length) {
    const fallback = 'admin@dosnine.com';
    recipients.push(fallback);
  }

  const rows = Object.entries(details || {});
  const results = await Promise.allSettled(recipients.map((to) => sendBrevoEmail({
    to,
    subject,
    htmlContent: `<h2>${escapeHtml(subject)}</h2><table>${rows.map(([label, value]) => (
      `<tr><th align="left">${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`
    )).join('')}</table>`,
    textContent: `${subject}\n\n${rows.map(([label, value]) => `${label}: ${value}`).join('\n')}`,
  })));
  const failed = results.filter((result) => result.status === 'rejected');
  failed.forEach((result) => console.error('Admin notification email failed:', result.reason));
  return { sentCount: results.length - failed.length, failedCount: failed.length };
}
