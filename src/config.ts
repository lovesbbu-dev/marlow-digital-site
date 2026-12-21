/**
 * Central agency contact & brand configuration.
 * Update these values before exporting and uploading to public_html.
 */
export const AGENCY_CONFIG = {
  brandName: 'Marlow Digital',
  email: 'majidalik211@gmail.com',
  /** Digits only with country code for wa.me links. */
  whatsappNumber: '923273774080',
  /** Human-readable display string for the contact section. */
  whatsappDisplay: '+92 327 3774080',
  responseExpectation: 'Typical reply within one business day',
  serviceRegions: 'Serving businesses internationally across time zones',
} as const;

export function buildWhatsAppUrl(message: string): string {
  const digits = AGENCY_CONFIG.whatsappNumber.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildMailtoUrl(subject: string, body: string): string {
  return `mailto:${AGENCY_CONFIG.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
