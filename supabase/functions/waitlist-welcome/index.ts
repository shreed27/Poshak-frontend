// Welcome message for waitlist signups: an email (Gmail SMTP) and a WhatsApp template (WhatsApp Cloud API).
// - Called by the app right after someone joins: welcomes that person.
// - Called by a full admin with {"all": true}: welcomes everyone not yet welcomed (backlog).
// Each channel is skipped when its secrets are not set, and every send is recorded so nobody gets it twice.
//
// Secrets:
//   Email:    GMAIL_USER (e.g. kartikayjalota2003@gmail.com), GMAIL_APP_PASSWORD (16-char Google app password),
//             optional MAIL_FROM_NAME (default "Pohsak"), REPLY_TO
//   WhatsApp: WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, optional WHATSAPP_WELCOME_TEMPLATE (default "pohsak_waitlist_welcome")
import { SMTPClient } from 'https://deno.land/x/denomailer@1.6.0/mod.ts';
import { handle, json, requireUser, serviceClient, HttpError } from '../_shared/razorpay.ts';

const env = (k: string) => Deno.env.get(k) ?? '';
const first = (name?: string | null, email?: string | null) => (name || email || 'there').trim().split(/[\s@]+/)[0];
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const clean = (s: string) => s.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();

type Row = { user_id: string; name: string | null; email: string | null; phone: string | null; area: string | null; joined_at: string;
             welcomed_email_at: string | null; welcomed_whatsapp_at: string | null };

const emailBody = (r: Row, pos: number) => {
  const name = first(r.name, r.email), area = r.area || 'your area';
  const text = `Hi ${name},

Thanks for joining the Pohsak waitlist! You're #${pos} in line.

We're getting ready to start doorstep laundry in Bengaluru:
- Free pickup and delivery
- Wash & Fold ₹59/kg, Wash, Fold & Iron ₹89/kg
- Weighed at your door, pay after weighing

We'll message you the day we start in ${area}. Questions? Just reply to this email or WhatsApp us on +91 91610 91144.

Kartikay
Pohsak · pohsak.com`;
  const html = `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;font-size:15px;line-height:1.55;color:#17181c;max-width:520px">
  <p>Hi ${esc(name)},</p>
  <p>Thanks for joining the <b>Pohsak</b> waitlist! You’re <b>#${pos}</b> in line.</p>
  <p>We’re getting ready to start doorstep laundry in Bengaluru:</p>
  <ul style="padding-left:18px;margin:0 0 12px">
    <li>Free pickup and delivery</li>
    <li>Wash &amp; Fold ₹59/kg · Wash, Fold &amp; Iron ₹89/kg</li>
    <li>Weighed at your door, pay after weighing</li>
  </ul>
  <p>We’ll message you the day we start in ${esc(area)}. Questions? Just reply to this email or WhatsApp us on <a href="https://wa.me/919161091144">+91 91610 91144</a>.</p>
  <p style="margin-top:20px">Kartikay<br><span style="color:#7c808a">Pohsak · <a href="https://pohsak.com" style="color:#ef5a24">pohsak.com</a></span></p>
</div>`;
  return { text, html };
};

const sendEmail = async (r: Row, pos: number) => {
  const { text, html } = emailBody(r, pos);
  const client = new SMTPClient({ connection: { hostname: 'smtp.gmail.com', port: 465, tls: true, auth: { username: env('GMAIL_USER'), password: env('GMAIL_APP_PASSWORD') } } });
  try {
    await client.send({
      from: `${env('MAIL_FROM_NAME') || 'Pohsak'} <${env('GMAIL_USER')}>`,
      to: r.email!,
      replyTo: env('REPLY_TO') || env('GMAIL_USER'),
      subject: `You're on the Pohsak waitlist (#${pos})`,
      content: text,
      html,
    });
  } finally {
    await client.close();
  }
};

const sendWhatsApp = async (r: Row, pos: number) => {
  // Template (create once in Meta WhatsApp Manager, language English):
  //   "Hi {{1}}, thanks for joining the Pohsak waitlist! You're #{{2}} in line. We'll message you here the day
  //    doorstep laundry starts in {{3}}. Reply anytime if you have questions. – Team Pohsak"
  const res = await fetch(`https://graph.facebook.com/v20.0/${env('WHATSAPP_PHONE_NUMBER_ID')}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env('WHATSAPP_TOKEN')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp', to: `91${r.phone}`, type: 'template',
      template: {
        name: env('WHATSAPP_WELCOME_TEMPLATE') || 'pohsak_waitlist_welcome', language: { code: 'en' },
        components: [{ type: 'body', parameters: [
          { type: 'text', text: clean(first(r.name, r.email)) }, { type: 'text', text: String(pos) }, { type: 'text', text: clean(r.area || 'your area') },
        ] }],
      },
    }),
  });
  if (!res.ok) throw new Error(`WhatsApp ${res.status}: ${(await res.text()).slice(0, 200)}`);
};

Deno.serve(handle(async (req) => {
  const { user } = await requireUser(req);
  const svc = serviceClient();
  const body = await req.json().catch(() => ({}));
  const emailOn = Boolean(env('GMAIL_USER') && env('GMAIL_APP_PASSWORD'));
  const waOn = Boolean(env('WHATSAPP_TOKEN') && env('WHATSAPP_PHONE_NUMBER_ID'));

  let rows: Row[];
  if (body.all) {
    // Backlog: full admins only (view-only admins cannot send).
    const { data: me } = await svc.from('profiles').select('role, email').eq('id', user.id).maybeSingle();
    if (me?.role !== 'admin') throw new HttpError(403, 'Admins only');
    const { data: acc } = await svc.from('staff_emails').select('view_only').eq('email', String(me.email || '').toLowerCase()).maybeSingle();
    if (acc?.view_only) throw new HttpError(403, 'View-only access: you cannot send messages.');
    const { data } = await svc.from('waitlist').select('*').or('welcomed_email_at.is.null,welcomed_whatsapp_at.is.null').order('joined_at').limit(200);
    rows = (data || []) as Row[];
  } else {
    const { data } = await svc.from('waitlist').select('*').eq('user_id', user.id).maybeSingle();
    if (!data) throw new HttpError(404, 'Join the waitlist first');
    rows = [data as Row];
  }

  const { data: all } = await svc.from('waitlist').select('user_id, joined_at').order('joined_at');
  const position = new Map((all || []).map((r: { user_id: string }, i: number) => [r.user_id, i + 1]));
  const result = { email: { sent: 0, skipped: !emailOn }, whatsapp: { sent: 0, skipped: !waOn }, errors: [] as string[] };

  for (const r of rows) {
    const pos = position.get(r.user_id) || 0;
    const patch: Record<string, unknown> = {};
    const errs: string[] = [];
    if (emailOn && !r.welcomed_email_at && r.email) {
      try { await sendEmail(r, pos); patch.welcomed_email_at = new Date().toISOString(); result.email.sent++; } catch (e) { errs.push(`email: ${(e as Error).message}`); }
    }
    if (waOn && !r.welcomed_whatsapp_at && r.phone) {
      try { await sendWhatsApp(r, pos); patch.welcomed_whatsapp_at = new Date().toISOString(); result.whatsapp.sent++; } catch (e) { errs.push(`whatsapp: ${(e as Error).message}`); }
    }
    if (errs.length) { patch.welcome_error = errs.join(' | ').slice(0, 500); result.errors.push(`${r.email || r.phone}: ${errs.join(' | ')}`); }
    else if (Object.keys(patch).length) patch.welcome_error = null;
    if (Object.keys(patch).length) await svc.from('waitlist').update(patch).eq('user_id', r.user_id);
  }
  return json(result);
}));
