/**
 * Xpedition Legal & Trust Configuration
 *
 * Centralized, authoritative metadata for legal policies, terms,
 * AI transparency disclosures, and support contact details.
 */

export interface LegalConfig {
  productName: string;
  legalEntityPlaceholder: string;
  legalEntityVerified: boolean;
  supportEmail: string;
  supportEmailVerified: boolean;
  policyVersion: string;
  effectiveDate: string;
  lastUpdated: string;
  trustRoutes: {
    privacy: string;
    terms: string;
    aiTransparency: string;
    disclaimer: string;
    sources: string;
    trustCenter: string;
  };
}

export const LEGAL_CONFIG: LegalConfig = {
  productName: 'Xpedition',
  // Owner action required before public production release: replace placeholder with verified operator entity & support inbox.
  legalEntityPlaceholder: 'Xpedition Learning Systems (Owner Legal Entity Pending Verification)',
  legalEntityVerified: false,
  supportEmail: 'support@xpeditionedu.com',
  supportEmailVerified: false,
  policyVersion: '1.1.0',
  effectiveDate: 'December 2026',
  lastUpdated: 'December 27, 2026',
  trustRoutes: {
    privacy: '/privacy',
    terms: '/terms',
    aiTransparency: '/ai-transparency',
    disclaimer: '/disclaimer',
    sources: '/sources',
    trustCenter: '/trust',
  },
};
