# Waitlist welcome messages

New waitlist signups get a short welcome automatically by email and WhatsApp. For people already on the list, use
Admin → Waitlist → **Send welcome to N not yet welcomed**. Each person is welcomed once per channel; the list shows
"Email sent" / "WhatsApp sent".

## Email (Gmail) — 5 minutes
1. Sign in to the sending Gmail (kartikayjalota2003@gmail.com).
2. myaccount.google.com → Security → turn on **2-Step Verification**.
3. Security → **App passwords** → name it "Pohsak" → copy the 16-letter password.
4. Run `bash scripts/setup-waitlist-welcome.sh` and paste it when asked.

Gmail allows about 500 emails a day from a normal account. Replies go to the same Gmail.

## WhatsApp (+91 91610 91144) — needs Meta approval
Automatic WhatsApp messages are only allowed through the official **WhatsApp Business Platform**.
Messaging from a normal WhatsApp number with automation gets the number banned.

1. business.facebook.com → create/verify a Business portfolio for Pohsak.
2. developers.facebook.com → My Apps → Create app (type **Business**) → add **WhatsApp**.
3. WhatsApp → API Setup → **Add phone number** → +91 91610 91144 → verify by SMS/call.
   Note: a number on the WhatsApp Cloud API can no longer be used in the normal WhatsApp app.
   If that number must stay on your phone, use a second number for the API.
4. WhatsApp Manager → Message templates → **Create template**:
   - Name: `pohsak_waitlist_welcome` · Category: Utility (or Marketing) · Language: English
   - Body: `Hi {{1}}, thanks for joining the Pohsak waitlist! You're #{{2}} in line. We'll message you here the day doorstep laundry starts in {{3}}. Reply anytime if you have questions. – Team Pohsak`
   - Samples: {{1}} = Asha, {{2}} = 12, {{3}} = Koramangala
5. Business settings → System users → create one → generate a **permanent token** with `whatsapp_business_messaging`.
6. Copy the **Phone number ID** (API Setup page) and the token, then run `bash scripts/setup-waitlist-welcome.sh` again.

Meta charges per business-initiated message (a few paise to ~₹1 in India depending on category).
