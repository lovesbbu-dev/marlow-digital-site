/**
 * Central agency contact & brand configuration.
 * Update these values before exporting and uploading to public_html.
 */
export const AGENCY_CONFIG = {
  brandName: 'Marlow Digital',
  email: 'hello@marlowdigital.com',
  /** Digits only with country code for wa.me links (replace with your live business number). */
  whatsappNumber: '15550192834',
  /** Human-readable display string for the contact section. */
  whatsappDisplay: '+1 (555) 019-2834',
  responseExpectation: 'Typical reply within one business day',
  serviceRegions: 'Serving businesses internationally across time zones',
  social: {
    linkedin: 'https://www.linkedin.com',
    instagram: 'https://www.instagram.com',
    youtube: 'https://www.youtube.com',
    x: 'https://x.com',
  },
} as const;

export function buildWhatsAppUrl(message: string): string {
  const digits = AGENCY_CONFIG.whatsappNumber.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildMailtoUrl(subject: string, body: string): string {
  return `mailto:${AGENCY_CONFIG.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
