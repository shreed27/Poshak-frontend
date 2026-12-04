#!/usr/bin/env bash
# Switch on automatic welcome messages for waitlist signups (email now, WhatsApp when Meta approves it).
# Also redeploys the refund / reconciliation functions (view-only admin protection).
# Run in your own terminal:  bash scripts/setup-waitlist-welcome.sh
set -euo pipefail
REF="ypckpieqipvovmfcotgq"
SB="npx -y supabase@3.2.0"
cd "$(dirname "$0")/.."

echo "== Pohsak: automatic waitlist welcome =="
echo "Step 1  Sign in to Supabase (browser opens)."
$SB login

echo
echo "Step 2  Email (Gmail)."
echo "  Needs a Google *app password* for the Gmail that sends the email:"
echo "  myaccount.google.com → Security → 2-Step Verification (turn on) → App passwords → create 'Pohsak' → copy the 16 letters."
read -r -p "  Gmail address that sends [kartikayjalota2003@gmail.com]: " GUSER; GUSER="${GUSER:-kartikayjalota2003@gmail.com}"
read -r -s -p "  App password (hidden; Enter to skip email): " GPASS; echo
GPASS="${GPASS// /}"
if [ -n "$GPASS" ]; then
  $SB secrets set --remote="$REF" --yes GMAIL_USER="$GUSER" GMAIL_APP_PASSWORD="$GPASS" MAIL_FROM_NAME="Pohsak" REPLY_TO="$GUSER"
  echo "  Email: on"
else
  echo "  Email: skipped"
fi

echo
echo "Step 3  WhatsApp (optional now; needs Meta WhatsApp Business setup, see docs/WAITLIST_WELCOME.md)."
read -r -p "  WhatsApp phone number ID (Enter to skip): " WAID
if [ -n "$WAID" ]; then
  read -r -s -p "  WhatsApp permanent access token (hidden): " WATOKEN; echo
  $SB secrets set --remote="$REF" --yes WHATSAPP_PHONE_NUMBER_ID="$WAID" WHATSAPP_TOKEN="$WATOKEN" WHATSAPP_WELCOME_TEMPLATE="pohsak_waitlist_welcome"
  echo "  WhatsApp: on"
else
  echo "  WhatsApp: skipped (run this script again once Meta approves the template)"
fi

echo
echo "Step 4  Deploying functions…"
$SB functions deploy waitlist-welcome refund-payment reconcile-payments --remote="$REF" --use-api --yes
echo
echo "Done. New signups get the welcome automatically. For people already on the list:"
echo "Admin → Waitlist → 'Send welcome to N not yet welcomed'."
