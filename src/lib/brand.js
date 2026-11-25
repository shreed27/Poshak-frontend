// Business identity. Admin → Prices & settings can override phone/email; anything still pointing at the old
// poshak.in addresses (which have no mailbox) or the old company name is corrected here, so customers never see it.
export const BRAND = {
  name: 'Pohsak',
  phone: '+91 91610 91144',
  email: 'kartikar.j@pohsak.com',
};
export const telHref = (p) => `tel:${String(p).replace(/[^+\d]/g, '')}`;
export const fixEmail = (e) => (!e || /@poshak\.in$/i.test(String(e).trim()) ? BRAND.email : String(e).trim());
export const fixLegalName = (n) => (!n || /poshak|pvt\.?\s*ltd|private\s+limited/i.test(n) ? BRAND.name : n);
// Text stored in the database (policies, notifications) may still carry the old spelling of the name.
export const brandify = (t) => (typeof t === 'string' ? t.replace(/Poshak/g, 'Pohsak').replace(/poshak(?![_\-.@])/g, 'pohsak') : t);
export const supportPhone = (support) => (support?.phone || '').trim() || BRAND.phone;
export const supportEmail = (support) => fixEmail(support?.email);
export const grievanceEmail = (support) => fixEmail(support?.grievance_email || support?.email);
