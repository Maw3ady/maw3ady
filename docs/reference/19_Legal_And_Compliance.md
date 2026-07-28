# Maw3ady — Legal & Compliance

> Privacy policy structure, terms of service, shop owner agreement, data retention, and compliance considerations.

---

## Disclaimer

**This document provides a framework for legal documentation, not legal advice.** Have all final legal documents reviewed by a qualified lawyer familiar with Lebanese law and the jurisdictions you operate in.

For Maw3ady operating from Lebanon with users primarily in Lebanon but data hosted in EU (Frankfurt), you should consult lawyers familiar with:
- Lebanese commercial law
- GDPR (because Frankfurt-hosted)
- Any applicable Lebanese consumer protection law

---

## Legal Documents Needed

| Document | Audience | Purpose |
|---|---|---|
| Privacy Policy | All users | How we collect, use, share data |
| Terms of Service (Customers) | Customers | Rules for using the platform to book |
| Shop Owner Agreement | Shops | Business terms, fees, responsibilities |
| Acceptable Use Policy | All users | What's not allowed |
| Cookie Policy | All users | Tracking cookies disclosure |
| Refund Policy | Shops | Subscription refund terms |
| Data Processing Addendum | Shops (B2B) | GDPR-required for B2B contracts |

---

## 1. Privacy Policy

### Required Sections

```markdown
# Privacy Policy

Last updated: [DATE]

## 1. Who We Are

Maw3ady ("we", "us", "our") is operated by [Legal Entity Name], 
registered in Lebanon at [Address]. You can contact us at 
privacy@maw3ady.com.

## 2. What Data We Collect

### Information you provide:
- Account information: name, email, phone, password (encrypted)
- Profile information: photo, preferences, date of birth (optional)
- Shop information (for shop owners): business name, address, services,
  staff details, business documents for verification
- Booking information: services booked, appointment times, notes, 
  payment method
- Communication: messages with shops, support tickets
- Reviews and ratings

### Information collected automatically:
- Device information: IP address, browser, operating system
- Usage data: pages visited, features used, timestamps
- Location data: approximate location based on IP (for finding nearby shops)
- Cookies and tracking technologies (see Cookie Policy)

### Information from third parties:
- Authentication providers (Google, Apple) if you use social login
- Payment processor (Whish Money) for transaction confirmations

## 3. How We Use Your Data

We use your data to:
- Provide the booking platform (matching customers with shops)
- Process payments and prevent fraud
- Send transactional emails (booking confirmations, reminders)
- Improve our services (analytics, debugging)
- Comply with legal obligations
- Protect against abuse and fraud
- Send marketing communications (only with your consent)

We do NOT:
- Sell your personal data to third parties
- Use your data for advertising on other platforms
- Share your data with third parties except as described below

## 4. Data Sharing

We share data with:
- **Shops you book with:** your name, phone, email, booking details
- **Service providers:** Supabase (database hosting in EU), Resend (email 
  delivery), Google Maps (geocoding), Sentry (error tracking), PostHog 
  (analytics) — all under contractual data protection obligations
- **Whish Money:** payment processing data for subscription transactions
- **Legal authorities:** when required by valid legal process

## 5. Data Storage and Security

- Data is stored on Supabase Cloud servers in Frankfurt, Germany (EU)
- All data encrypted in transit (TLS 1.2+) and at rest (AES-256)
- Access strictly limited to authorized personnel
- Row-level security ensures shops can only see their own data
- Customer data isolated between shops
- See Security section for detailed practices

## 6. Your Rights

You have the right to:
- **Access:** request a copy of your data
- **Rectification:** correct inaccurate data
- **Erasure:** delete your account and data
- **Portability:** export your data in machine-readable format
- **Restriction:** limit how we process your data
- **Objection:** opt out of marketing
- **Withdraw consent:** for any consent-based processing

To exercise these rights, contact privacy@maw3ady.com or use 
the account settings in your profile.

## 7. Data Retention

- **Active accounts:** retained while account is active
- **Deleted accounts:** anonymized after 30-day grace period
- **Appointments:** kept indefinitely for shop business records, but 
  customer info anonymized after customer account deletion
- **Audit logs:** 2 years
- **Deposit receipts:** 1 year after deposit resolution
- **Marketing data:** until consent withdrawn

## 8. Children

Maw3ady is not intended for users under 16. We do not knowingly collect 
data from children under 16. If we learn we have collected such data, 
we will delete it promptly. Contact us if you believe we have 
inadvertently collected data from a child.

## 9. International Transfers

Your data is processed in the EU (Frankfurt, Germany). If you are 
outside the EU, this constitutes an international transfer. We rely on 
Standard Contractual Clauses (SCCs) and other appropriate safeguards 
to protect your data.

## 10. Cookies

See our Cookie Policy at maw3ady.com/cookies.

## 11. Changes to This Policy

We may update this policy. We'll notify users of material changes via 
email or in-app notification at least 30 days before changes take effect.

## 12. Contact

Privacy questions: privacy@maw3ady.com
Data Protection: dpo@maw3ady.com
General support: support@maw3ady.com

For EU residents, you have the right to lodge a complaint with your 
local data protection authority.
```

---

## 2. Terms of Service (Customers)

### Required Sections

```markdown
# Terms of Service - Customers

Last updated: [DATE]

## 1. Agreement to Terms

By using Maw3ady, you agree to these Terms. If you don't agree, don't 
use the platform.

## 2. Description of Service

Maw3ady is a platform that connects customers with personal care 
service providers (barbershops, hair salons, etc.) in Lebanon. We are 
NOT the service provider — we facilitate bookings between you and 
independent shops.

## 3. Account Registration

- You must be at least 16 years old to create an account
- You must provide accurate information
- You are responsible for keeping your password secure
- One person per account

## 4. Bookings

- All bookings are subject to shop confirmation
- Shop sets prices, services, and cancellation policies
- You are responsible for arriving on time
- Some bookings require deposits (paid via methods specified by the shop)
- Late arrivals may result in service shortening or cancellation at 
  shop's discretion

## 5. Payments

- Subscription fees (if applicable for premium features) charged via 
  Whish Money
- Service payments made directly to the shop (cash, Whish Money, or as 
  shop specifies)
- Deposits processed offline (cash, OMT, bank transfer) per shop's 
  instructions
- Maw3ady does NOT process service payments on behalf of shops

## 6. Cancellations and Refunds

- Cancellation policies are set by individual shops
- For deposit refunds, see the specific shop's cancellation window 
  (shown at booking)
- Customer-initiated cancellations within shop's refund window: deposit 
  refunded by shop
- Customer-initiated cancellations outside refund window: deposit 
  forfeited per shop's policy
- Shop-initiated cancellations: deposit refunded
- Disputes: contact the shop first; we can mediate if needed

## 7. Reviews

- You may only review shops where you completed an appointment
- Reviews must be honest and based on personal experience
- We may remove reviews that violate our content policy
- One review per appointment, editable within 7 days

## 8. Prohibited Conduct

You may not:
- Use the platform for any illegal purpose
- Create fake accounts or impersonate others
- Submit fake reviews
- Harass or abuse other users or shops
- Attempt to circumvent security measures
- Use automated systems to access the platform
- Resell or commercialize the platform without permission

Violation may result in account suspension or termination.

## 9. Shop No-Shows or Service Issues

If a shop cancels last-minute or provides unsatisfactory service:
- Contact the shop directly first
- If unresolved, contact support@maw3ady.com
- We may issue platform credits or mediate refunds
- Repeat issues with specific shops may result in their removal from 
  the platform

## 10. Disclaimer

Maw3ady provides a booking platform but does not guarantee the quality 
of services provided by shops. Shops are independent businesses 
responsible for their own services.

## 11. Limitation of Liability

To the maximum extent permitted by law, Maw3ady is not liable for:
- Quality of services provided by shops
- Disputes between you and shops
- Indirect, consequential, or punitive damages
- Damages exceeding amounts paid to Maw3ady (typically $0 for customers)

## 12. Account Termination

We may suspend or terminate accounts for:
- Violation of these Terms
- Fraudulent activity
- Repeated cancellations or no-shows
- Abuse of other users or shops

You may delete your account anytime via account settings.

## 13. Governing Law

These Terms are governed by Lebanese law. Disputes will be resolved in 
Lebanese courts.

## 14. Changes

We may update these Terms. Material changes will be communicated 30 
days in advance. Continued use after changes constitutes acceptance.

## 15. Contact

support@maw3ady.com
```

---

## 3. Shop Owner Agreement

This is the most important legal document — it governs your business relationship with paying customers.

### Required Sections

```markdown
# Maw3ady Shop Owner Agreement

Last updated: [DATE]

## 1. Parties

This Agreement is between:
- **Maw3ady** ("Platform", "we", "us"), operated by [Legal Entity]
- **You** ("Shop", "Shop Owner")

By creating a shop account, you agree to this Agreement.

## 2. Service Description

Maw3ady provides:
- Online booking platform for your shop
- Customer management tools
- Calendar and scheduling
- Payment processing for platform subscription (via Whish Money)
- Marketing reach (discovery by customers)
- Analytics and insights

## 3. Subscription Plans

### Pricing
- Monthly plan: $35/month USD
- Annual plan: $357/year USD (15% discount, equivalent to ~$29.75/month)
- Prices are exclusive of any applicable Lebanese taxes

### Trial Period
- 30-day free trial with full feature access
- No credit card required to start trial
- Trial converts to paid subscription only with explicit action
- After trial: account becomes read-only, no new bookings, until 
  subscription activated

### Billing
- Monthly: charged on signup, then monthly on same date
- Annual: charged on signup, then annually on same date
- Payment via Whish Money payment link
- Failed payment: 7-day grace period, then service suspended

### Refunds
- Monthly: no refunds for partial months
- Annual: one-time refund available within 7 days of payment, ONE per 
  shop ever (anti-fraud measure)
- After 7-day annual refund window: no refunds
- Refund processed within 14 business days

## 4. No Booking Fees

Maw3ady charges only the subscription fee. We do NOT charge:
- Commission on bookings
- Per-transaction fees
- Setup or onboarding fees
- Additional fees for premium features

This is a fixed-fee model, unlike commission-based competitors.

## 5. Your Responsibilities

### Service Delivery
- You provide the services listed on your profile
- You set prices, durations, and policies
- You honor confirmed bookings
- You handle customer payments for services directly (not via Maw3ady)
- You provide quality service consistent with industry standards
- You maintain professional licenses required for your services

### Profile Accuracy
- Information on your profile must be accurate
- Photos must be of your actual shop and services
- You may not misrepresent qualifications or services
- Verification documents must be authentic

### Customer Treatment
- Treat customers professionally and respectfully
- Maintain customer confidentiality
- Comply with applicable consumer protection laws
- Address customer complaints in good faith

### Operational
- Keep your calendar up to date
- Mark appointments as completed promptly
- Confirm or reject deposits within reasonable time
- Respond to customer messages

## 6. Verification

- Shops may be verified by Maw3ady (badge displayed on profile)
- Verification is at our discretion
- We may require documents (business registration, owner ID)
- Verification expires annually and must be renewed
- False verification claims result in account termination

## 7. Deposits and Payment Receipts

Maw3ady facilitates deposit collection but does NOT process funds:
- You set deposit requirements per service
- Customers pay deposits via methods you specify (cash, OMT, bank transfer)
- You upload receipts confirmation in the platform
- You're responsible for accurately confirming deposits received
- Disputed deposits: you bear responsibility for resolution

## 8. Reviews

- All reviews from real customers with completed appointments
- You may respond to reviews
- You may flag inappropriate reviews for our moderation
- Removing legitimate negative reviews violates this Agreement
- Soliciting fake positive reviews violates this Agreement

## 9. Prohibited Conduct

You may not:
- Use the platform for illegal services or activities
- Discriminate against customers based on protected characteristics
- Solicit customers to book outside the platform to avoid the 
  subscription fee
- Share customer contact information with third parties
- Create multiple shop accounts to circumvent verification
- Manipulate ratings, reviews, or booking data
- Engage in fraudulent behavior (false claims, fake verifications)
- Violate any applicable law

## 10. Customer Data

- You may use customer data only to provide services to those customers
- You may not sell, share, or commercialize customer data
- You must comply with applicable data protection laws
- Customer data remains accessible to customer (their right to access)
- Upon shop account termination, you must export needed data within 
  30 days; we will then delete or anonymize

## 11. Intellectual Property

- You retain ownership of your shop content (name, photos, descriptions)
- You grant Maw3ady a license to display this content on the platform
- This license expires when you delete content or close your account
- Maw3ady owns the platform, software, and aggregate data
- You may not copy or reverse-engineer the platform

## 12. Suspension and Termination

We may suspend or terminate your account for:
- Subscription payment failure (after grace period)
- Repeated customer complaints
- Fraud or abuse
- Violation of this Agreement
- Failure of verification
- Negative impact on platform reputation

You may close your account anytime via settings.

### Effect of Termination
- Subscription fees already paid are not refunded (except per refund policy)
- Existing confirmed bookings: you must honor them
- Customer data: 30 days to export before deletion
- We retain transaction records for legal compliance (7 years)

## 13. Disputes

For disputes with customers:
- Resolve directly with customer when possible
- Maw3ady may mediate at our discretion (not obligation)
- Final resolution at our discretion if necessary

For disputes with Maw3ady:
- First contact: support@maw3ady.com
- Good-faith negotiation
- Lebanese law governs
- Lebanese courts have jurisdiction
- Class actions waived (individual disputes only)

## 14. Liability

### Maw3ady's Liability
Maximum liability to you: amount you paid in subscription fees in the 
preceding 12 months.

We are NOT liable for:
- Customer behavior or no-shows
- Lost revenue from platform downtime (we provide reasonable uptime, 
  but no SLA in Phase 1)
- Indirect, consequential, or punitive damages

### Your Indemnification
You indemnify Maw3ady against claims arising from:
- Your service delivery
- Disputes with customers
- Your violation of laws
- Your violation of this Agreement

## 15. Modifications

We may modify this Agreement. Material changes communicated 30 days 
in advance via email and in-platform notice. Continued use after 
changes constitutes acceptance.

If you don't agree to changes: cancel your account before they take 
effect; subscription will be refunded pro-rated for unused period.

## 16. Force Majeure

Neither party is liable for delays due to events beyond reasonable 
control (natural disasters, war, government action, infrastructure 
failures).

## 17. Independent Contractors

Nothing in this Agreement creates a partnership, joint venture, 
employer-employee, or agency relationship. You are an independent 
business; we are an independent platform.

## 18. Entire Agreement

This Agreement, together with the Privacy Policy and Acceptable Use 
Policy, is the entire agreement between you and Maw3ady regarding 
the Service.

## 19. Severability

If any provision is found unenforceable, the rest remains in effect.

## 20. Contact

support@maw3ady.com
legal@maw3ady.com
[Physical address]
```

---

## 4. Acceptable Use Policy

```markdown
# Acceptable Use Policy

Applies to all users (customers, shops, admins).

## You may NOT use Maw3ady to:

### Illegal Activity
- Engage in any illegal activity under Lebanese law
- Promote violence, terrorism, or illegal substances
- Sell prohibited products or services

### Harmful Content
- Post content that is discriminatory, hateful, threatening, or harassing
- Sexualize minors
- Share sexually explicit content without context (some adult-oriented 
  beauty services are permitted with appropriate framing)
- Share violent or graphic content

### Fraud and Abuse
- Create fake accounts
- Impersonate others
- Submit false reviews
- Manipulate ratings
- Engage in payment fraud
- Identity theft

### Platform Abuse
- Attempt to hack, breach, or bypass security
- Scrape data or use automated systems
- Reverse engineer the platform
- Interfere with other users' access
- Spam other users

### Commercial Misuse
- Resell access to the platform without permission
- Use customer data for purposes other than providing services
- Solicit customers to bypass the platform

## Consequences

Violations result in:
- Warning
- Content removal
- Account suspension
- Account termination
- Legal action when appropriate

We may report serious violations to law enforcement.

## Reporting Violations

Report violations: abuse@maw3ady.com

Include:
- Description of violation
- User/shop involved
- Date/time
- Screenshots if applicable

We investigate all reports.
```

---

## 5. Cookie Policy

```markdown
# Cookie Policy

We use cookies and similar technologies to operate, secure, and 
improve Maw3ady.

## Types of Cookies

### Strictly Necessary (always on)
- Authentication tokens
- Security tokens
- Session identifiers
- Cannot be disabled

### Functional (optional)
- Language preferences
- Display preferences
- Recently viewed shops

### Analytics (optional, requires consent)
- PostHog analytics cookies
- Aggregate usage data
- Helps us improve the product

### Marketing
We do NOT use marketing/advertising cookies.

## Managing Cookies

You can control cookies via:
- Browser settings
- Our cookie consent banner (first visit)
- Account settings (for logged-in users)

Disabling functional cookies may reduce platform usability.

## Third-Party Cookies

Some integrations may set their own cookies:
- Google Maps (for map functionality)
- Cloudflare (for security/CAPTCHA)
- Supabase (for authentication)

These are governed by their respective privacy policies.
```

---

## 6. Cookie Consent Implementation

For GDPR compliance, implement a cookie consent banner:

```typescript
// components/cookie-consent.tsx
'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';

export function CookieConsent() {
  const [show, setShow] = useState(false);
  
  useEffect(() => {
    const consent = localStorage.getItem('cookie-consent');
    if (!consent) setShow(true);
  }, []);
  
  const accept = (level: 'all' | 'necessary') => {
    localStorage.setItem('cookie-consent', JSON.stringify({
      level,
      timestamp: new Date().toISOString(),
    }));
    
    // Configure PostHog based on consent
    if (level === 'all') {
      posthog.opt_in_capturing();
    } else {
      posthog.opt_out_capturing();
    }
    
    setShow(false);
  };
  
  if (!show) return null;
  
  return (
    <div className="fixed bottom-0 left-0 right-0 bg-background border-t p-4 shadow-lg z-50">
      <div className="max-w-4xl mx-auto flex flex-col md:flex-row gap-4 items-start">
        <p className="text-sm flex-1">
          We use cookies to provide essential functionality and 
          (with your consent) to improve the platform via analytics. 
          See our <a href="/cookies" className="underline">Cookie Policy</a>.
        </p>
        <div className="flex gap-2 shrink-0">
          <Button variant="outline" onClick={() => accept('necessary')}>
            Necessary only
          </Button>
          <Button onClick={() => accept('all')}>
            Accept all
          </Button>
        </div>
      </div>
    </div>
  );
}
```

---

## 7. Data Subject Rights Implementation

### Right to Access (Export Data)

```typescript
// app/api/account/export/route.ts
export async function GET(request: NextRequest) {
  // Returns JSON file with all user data
  // Implementation in 18_Backup_And_Recovery.md
}
```

### Right to Deletion

Already in `06_Auth_Configuration.md`:
- 30-day grace period
- Anonymization of appointment records
- Hard delete after grace period

### Right to Rectification

Standard profile editing in account settings.

### Right to Restriction

Phase 1: not specifically implemented. If a user requests restriction:
- Manual admin action: suspend account
- Note in user profile
- Process manually

Phase 2 consideration: build self-service restriction.

---

## 8. Data Processing Agreement (DPA)

For B2B compliance with GDPR, offer a DPA to shops. Required if you process data on behalf of EU shops.

Template covers:
- Roles (controller vs processor)
- Categories of data processed
- Subject matter and duration
- Subprocessor list (Supabase, Resend, Google, etc.)
- Security measures
- Audit rights
- Data breach notification
- Standard Contractual Clauses

Lawyer should draft this. Typical 5-10 pages.

---

## 9. Lebanese Compliance Notes

### Commercial Registration

- Maw3ady operating as a business in Lebanon requires:
  - Commercial Register (Registre du Commerce) registration
  - Tax ID (NDC)
  - VAT registration (if turnover exceeds threshold)
  - Possibly Ministry of Economy notification

### Taxation

- Lebanese corporate income tax: 17%
- VAT on subscription fees: 11% (currently)
- Need to issue tax-compliant invoices to shops

### Consumer Protection

- Lebanon has limited but growing consumer protection law
- Best practice: GDPR-level protections (more is fine)
- Truth in advertising
- Honor stated terms

### Data Localization

Lebanon doesn't currently mandate local data storage. Frankfurt 
hosting is legally fine.

---

## 10. International Considerations

### EU Users

If EU residents use Maw3ady (tourists, expats):
- GDPR fully applies
- Standard Contractual Clauses for any data transfer
- DPO consideration (Data Protection Officer)
- For Phase 1 scale, DPO not strictly required, but designate a 
  privacy contact (privacy@maw3ady.com)

### Other Countries

If Phase 2 expands beyond Lebanon, each country may add:
- Local consumer protection law
- Data protection regulations (UAE, KSA, etc. all have own laws)
- Currency and tax requirements
- Business registration in that country

Don't expand without legal review for each new market.

---

## 11. Records Retention

Beyond customer data, retain these for legal/business compliance:

| Record | Retention |
|---|---|
| Financial records (invoices, payments) | 10 years (Lebanese law) |
| Tax records | 10 years |
| Customer data (active) | While account active |
| Customer data (deleted) | 30 days grace + anonymize |
| Audit logs | 2 years |
| Marketing consent records | While consent valid + 3 years after withdrawal |
| Contracts and agreements | 10 years from termination |
| Communication records (support) | 2 years |
| Legal correspondence | Permanent |

---

## 12. Insurance Considerations

For Phase 1 with small revenue:
- May not be necessary
- Re-evaluate as revenue grows

When to consider:
- **General liability:** in case someone sues for service-related issues 
  (we'd argue we're not service provider, but defense costs matter)
- **Cyber liability:** for breach response costs
- **E&O (Errors and Omissions):** for platform errors

Phase 2 budget: $1-3K/year for basic coverage.

---

## 13. Trademark and Brand Protection

### Trademark Registration

Register "Maw3ady" trademark in Lebanon and any expansion markets.

Lebanese trademark registration:
- Cost: ~$500-1000
- Timeline: 6-12 months
- Validity: 15 years (renewable)
- File at Ministry of Economy

### Domain Protection

Own:
- maw3ady.com (primary)
- maw3ady.lb (if available)
- maw3ady.app
- mawaedi.com (in case of confusion)
- Maw3ady on common platforms (Twitter/X, Instagram, etc.)

---

## 14. Implementation Timeline

### Pre-Launch (Required)

- [ ] Engage Lebanese lawyer
- [ ] Draft Privacy Policy
- [ ] Draft Customer ToS
- [ ] Draft Shop Owner Agreement
- [ ] Draft Acceptable Use Policy
- [ ] Draft Cookie Policy
- [ ] Set up cookie consent mechanism
- [ ] Build data export functionality
- [ ] Build account deletion flow
- [ ] Register trademark
- [ ] Secure key domains

### Post-Launch (Within 60 days)

- [ ] DPA template for B2B shops (if needed)
- [ ] Privacy officer contact published
- [ ] Internal data handling policies documented
- [ ] Staff training on privacy (when team grows)

### Ongoing

- [ ] Review policies annually
- [ ] Update for legal changes (especially GDPR enforcement actions)
- [ ] Audit consent records
- [ ] Process data subject requests within 30 days

---

## 15. Legal Costs Budget

### Initial Setup
- Lawyer for drafting initial documents: $2,000-5,000
- Trademark registration: $500-1,000
- Business registration in Lebanon: $200-500

### Ongoing
- Annual legal review: $500-1,500/year
- Trademark renewal: ~$300 every 15 years
- Insurance (when added): $1-3K/year

**Don't skip the lawyer.** Templates are starting points, not final documents. A few thousand dollars now prevents tens of thousands in problems later.

---

## 16. Verification Checklist

Pre-launch legal readiness:

- [ ] Business legally registered
- [ ] Tax IDs obtained
- [ ] Lawyer engaged and reviewing all documents
- [ ] Privacy Policy finalized and published
- [ ] Terms of Service (customer) finalized and published
- [ ] Shop Owner Agreement finalized
- [ ] Cookie Policy and consent mechanism active
- [ ] Acceptable Use Policy published
- [ ] Data subject rights flows functional (export, delete)
- [ ] Privacy contact published
- [ ] Trademark application filed
- [ ] Key domains secured
- [ ] Cyber liability insurance evaluated
- [ ] Records retention policy documented
