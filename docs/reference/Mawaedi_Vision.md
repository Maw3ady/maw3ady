# Mawaedi — Project Vision & Phase 1 Specification

> Lebanon's booking platform for personal care. Customers discover and book appointments at barbershops, hair salons, nail studios, makeup artists, and spas. Shops use Mawaedi as their daily operations tool. Built to scale across the Levant.

**Document version:** 2.0 (supersedes v1.0)
**Last updated:** Reflects all decisions through Domain 3 design sessions.

---

## 1. Vision

Mawaedi is the default booking platform for personal care services in Lebanon. It serves three audiences:

- **Customers** discover nearby shops, see real-time availability, and book in seconds (must register).
- **Shops** market their services, manage staff schedules, accept online bookings, and run their daily operations from a single tool.
- **The Mawaedi team** operates the platform, supports shops, monitors quality, and handles disputes.

The product is architected to be nationwide-ready from launch (any shop in any Lebanese governorate can sign up), with operational pilot focus starting in Beirut and Mount Lebanon. Long-term scale across the broader Levant is a design constraint, not a future migration.

The reference model is Planity (France) — a proven two-sided marketplace for hair and beauty — adapted to local payment rails (Whish Money for subscription billing), languages, and market conditions.

---

## 2. Service Categories

Mawaedi supports shops offering any combination of:

- **Barber** — fades, cuts, beard trims, hot towel shaves
- **Hair Salon** — cuts, color, blowouts, treatments, braids, styling
- **Nails** — manicure, pedicure, gel, nail art
- **Makeup** — bridal, editorial, everyday, special occasion
- **Spa** — massage, facials, body treatments, scrubs, waxing

A shop tags itself with one or more categories during onboarding. Customers filter discovery by category. The same booking flow handles all five categories.

Tattoo shops, product sales, and e-commerce are explicitly **out of scope** — not deferred, not Phase 2, but out.

---

## 3. Revenue Model

Single subscription model, no per-booking fees, no tiers.

| Item | Price |
|---|---|
| Free trial | 30 days, full access |
| Monthly subscription | $35/month |
| Annual subscription | $357/year (15% off, effectively $29.75/month) |

**That's the entire revenue model.** No marketplace booking fees. No commission on services. No transaction fees. Shops pay $35/month and get the entire platform.

**Trial behavior:** New shops get 30 days of full access. After day 30, they must subscribe to continue using the platform. No automatic downgrade to a free tier — the platform only has paid tier and trial.

**Why subscription only:**
- Predictable revenue (every shop = $35/month, regardless of activity)
- Shops welcome marketplace traffic (no per-booking penalty)
- No accounting complexity, no disputes about which bookings originated where
- Simpler sales pitch ("$35/month, no surprises")
- Aligns with how Planity, Square Appointments, and Acuity actually monetize

**Currency:** All prices in USD. LBP equivalent displayed via configurable exchange rate. Subscription billed in USD.

**Billing in Phase 1:** Whish doesn't support recurring subscriptions natively. Phase 1 sends manual monthly Whish payment links; the system tracks who owes what and when. Automated recurring billing infrastructure is a Phase 2 build.

---

## 4. Locked Decisions Summary

### Brand & Naming
| Decision | Choice |
|---|---|
| Brand name | Mawaedi |
| Pricing currency | USD |
| Launch language | English (Arabic and French in Phase 2; layouts already RTL-safe) |

### Geographic & Operational
| Decision | Choice |
|---|---|
| Launch geography | Nationwide-ready platform; operational pilot in Beirut + Mount Lebanon |
| Onboarding model | White-glove for pilot shops; self-serve as platform matures |
| Shop verification | Manual only by Mawaedi admins; expires annually |

### Tech Foundation
| Decision | Choice |
|---|---|
| Frontend framework | Next.js (React + TypeScript) |
| Backend platform | Supabase (Frankfurt region) |
| Database | PostgreSQL via Supabase, full RLS on every table |
| Hosting | Vercel (frontend) + Supabase Cloud (backend) |
| Payments | Whish Money for subscriptions; no online payment for deposits |
| Maps | Google Maps Platform |

### Account & Identity
| Decision | Choice |
|---|---|
| Customer accounts | Required (must register to book; email/password, social login, phone OTP) |
| Email verification | Required before first booking |
| Walk-in customers | Shops can manually create walk-in records (no platform account) |
| Walk-in to registered merging | Manual, suggested by system, confirmed by shop owner |
| Multi-shop ownership | Supported via shop_members join table |

### Booking Behavior
| Decision | Choice |
|---|---|
| Customer booking flow | Service → staff → date/time → register/login → confirm |
| Marketplace booking fee | None |
| Booking sources tracked | Marketplace, shop_direct, manual (for analytics, not billing) |

### Deposits
| Decision | Choice |
|---|---|
| Deposit payments | Offline only (cash, OMT, Whish person-to-person, bank transfer) |
| Receipt upload | 1 image, max 5MB, JPG/PNG/WebP/PDF, optional |
| Deposit confirmation | Manual by shop owner |
| Auto-cancel deadline | Per-service (12h–90 days), defaults to shop default (48h) |
| Slot hold | From booking creation, not from receipt upload |
| Receipt edits | Allowed before shop confirms; locked after |

### Customer Trust & Safety
| Decision | Choice |
|---|---|
| Blocked customers | See generic message with support contact path; specific reason stays private |
| Marketing consent | Opt-in checkbox at signup, default unchecked |
| Privacy policy | Drafted before launch with Lebanese counsel |

### Out of Scope
| Item | Status |
|---|---|
| Tattoo shops | Out (not Phase 2) |
| Product sales / e-commerce | Out (not Phase 2) |
| Online deposit payment processing | Out (offline only by design) |

---

## 5. Phase 1 Scope (4.5–5 months, 17–21 weeks)

### What's IN Phase 1

**Foundation**
- Authentication for customers, shop owners, admins (email/password, social login, phone OTP)
- Email verification required before first booking
- Multi-tenant data isolation via Supabase RLS on every table
- i18n scaffolding from day one (RTL-safe layouts, externalized strings)
- Currency handling (USD primary, LBP display layer with configurable rate)
- Time zones and DST handled correctly (UTC storage, shop timezone display)
- Audit logging on sensitive actions; full historical tracking on prices and hours

**Shop Owner Experience**
- Onboarding: account → shop profile → categories → services → staff → working hours → submit for review
- Status workflow: pending → active (admin-approved) → suspended (admin action)
- Dashboard home: today's agenda, weekly stats, quick actions
- Calendar: day and week views, color-coded by status
- Manual appointment creation with real-time conflict detection
- Service management with deposits per service
- **Service add-ons** (extras attached to base services)
- **Resources** (rooms, stations, equipment for spas, nail salons, etc.)
- Staff management: profiles, photos, bios, working hours, time off
- Customer database with notes, blocking capability, VIP flagging
- Walk-in customer entry and merging suggestions
- Subscription management: view plan, switch monthly/annual, view invoices

**Customer Experience**
- Account registration required (email/password or social login)
- Email verification before first booking
- Discovery: home page, search by location and category, results with map and list
- Shop profile: cover, info, categories, service menu, staff, reviews, "Book Now"
- Booking flow with add-on selection and resource awareness (transparent to customer)
- Deposit payment instructions (offline) with reference code
- Receipt upload for deposit verification
- Account: upcoming and past appointments, rebooking, favorite shops
- Email confirmations and reminders (24h before appointment)

**Admin Experience**
- Overview dashboard: total shops by status, customers, bookings, revenue trends
- Shop management with approval workflow, suspension, verification
- Subscription management and billing oversight
- Settings: subscription prices, trial period, exchange rate
- Team management with roles (owner/partner/employee) and permissions
- Audit log: searchable history of admin actions
- Customer dispute resolution (block appeals, support contact)

**Advanced Shop Analytics (Phase 1, including):**
- Time-based heatmaps (peak hours, slow days)
- Staff performance (bookings/revenue/no-shows per staff)
- Service performance (most-booked, highest-revenue services)
- Customer analytics (repeat rate, top customers, lifetime value)
- Financial reports (revenue trends, refunds, by payment method)
- Operational efficiency (utilization, no-show patterns)

**Infrastructure**
- Vercel deployment with CI/CD
- Supabase Frankfurt with daily backups + weekly off-site snapshots
- Sentry for error tracking
- PostHog for product analytics
- Uptime monitoring (UptimeRobot or Better Stack)
- Email via Resend or Postmark (transactional)
- Privacy policy, terms of service, shop partnership agreement (Lebanese counsel)

### What's NOT in Phase 1

| Feature | When |
|---|---|
| Predictive/comparative analytics (forecasts, peer comparison) | Phase 2 |
| Arabic localization + RTL UI | Phase 2 |
| French localization | Phase 2 |
| SMS reminders (Twilio) | Phase 2 |
| WhatsApp Business integration | Phase 2 |
| React Native mobile apps | Phase 3 |
| Loyalty programs, gift cards, packages | Phase 3 |
| Marketing automation, email campaigns | Phase 3 |
| Multi-branch chain management | Phase 3 |
| Tattoo shops | Out of scope |
| Product sales / e-commerce | Out of scope |
| Online deposit payment processing | Out of scope |

---

## 6. Database Schema

The complete schema is documented in separate domain documents:

- **Domains 1 & 2** (Identity, Shops, Staff, Services, Add-ons, Resources, Deposits) — see `Mawaedi_Schema_Domains_1_and_2.md`
- **Domain 3** (Customers, Appointments, Reviews, Notifications) — in progress
- **Domain 4** (Subscriptions, Invoices, Platform Settings, Audit Log) — pending

### Schema Principles

- Soft deletes on entities that may need restoration or historical analysis (`shops`, `staff`, `services`, `customers`, `addons`, `resources`)
- Hard deletes (cascade) on join tables and operational records
- Full historical tracking via `*_history` tables for audit and analytics (prices, hours)
- Pricing snapshots on `appointments` and `appointment_addons` (frozen at booking time)
- Customer name/phone snapshot on `appointments` (preserved through customer record changes)
- All currency stored as `numeric(10, 2)` for precision
- All timestamps stored in UTC, displayed in shop timezone
- Phone numbers normalized to E.164 format
- RLS policies on every table (designed once schema is fully locked)

---

## 7. Phase 1 Timeline (17–21 weeks)

| Weeks | Focus |
|---|---|
| 1–2 | Foundation: Next.js + Supabase setup, auth, schema migrations, RLS policies. Brand assets finalized by partner. Whish merchant application submitted. First shop visits start. |
| 3–4 | Shop side core: onboarding, profile, services, staff, working hours. |
| 5–6 | Resources, add-ons, deposit configuration UI. |
| 7–9 | The calendar engine: manual appointments, availability logic across staff + resources, statuses, deposit flow. |
| 10 | Customer side: discovery, public shop profiles. |
| 11–12 | Customer side booking flow: registration, booking with add-ons, deposit upload, confirmations. |
| 13–14 | Advanced shop analytics dashboards (a-f). |
| 15 | Admin dashboard, billing infrastructure, audit log. |
| 16 | Polish, internal testing, security review. |
| 17 | Pilot soft launch with first 5–10 shops, white-glove onboarding. |
| 18–21 | Buffer for issues, public launch, early feedback iteration. |

---

## 8. Phase 2 & Beyond

**Phase 2 (Months 6–8 post-launch):**
- Arabic localization with full RTL support
- French localization
- SMS reminders via Twilio
- Predictive and comparative analytics
- WhatsApp Business notifications
- Automated recurring subscription billing (when Whish supports or via workaround)

**Phase 3 (Year 2):**
- React Native mobile apps (customer-side first)
- Loyalty programs, gift cards, service packages
- Marketing automation and email campaigns
- Multi-branch chain management

**Phase 4 (Year 2+):**
- Levant expansion (Jordan, Cyprus, UAE)
- B2B partnerships
- White-label offering for chains

---

## 9. Operations (Non-Code, Critical)

Code is necessary but not sufficient. These run in parallel with development.

**Whish merchant onboarding.** Submit Day 1. Don't wait. Code work is Week 5–6 but paperwork timeline is unknown and outside your control.

**Pilot shop recruitment.** Start Week 2. Founders each visit 5 shops/week. Goal: 10 signed pilot shops by Week 17 (launch). Mix of categories — barbershop, hair salon, nail salon, spa.

**White-glove onboarding.** Each pilot shop gets in-person setup and training. Document every friction point — that becomes the self-serve onboarding flow for the next 1,000 shops.

**Customer support.** WhatsApp Business number for shop support, email for customer support. Defined SLAs (4-hour response during business hours). On-call rotation between founders.

**Legal.** Lebanese business registration, VAT registration if applicable, terms of service, privacy policy, shop partnership agreement. Use a Lebanese lawyer — don't copy templates from international platforms.

**Brand assets.** Logo, color palette, typography system, photography style guide, icon set. Owned by partner, finalized by Week 3.

---

## 10. Success Metrics for Phase 1

| Metric | Target |
|---|---|
| Pilot shops onboarded | 10 by launch (Week 17), 25 by Month 6 post-launch, 75 by Month 9 |
| Active shops (booked something in last 7 days) | >70% of onboarded shops |
| Bookings per active shop per week | 10+ by Month 3 post-launch, 25+ by Month 6 |
| Customer-side bookings as % of total | 30%+ by Month 4 post-launch |
| Trial → paid conversion rate | 40%+ |
| Monthly subscription churn | <5% |
| Annual subscription uptake | 30%+ of paying shops choose annual |
| NPS (shop owners) | >50 |
| Shop profile page load time on 3G | <2 seconds (server-rendered) |

---

## 11. Open Questions & Risks

**Whish API maturity and onboarding timeline.** Biggest unknown. Mitigation: submit application Day 1.

**Shop owner digital literacy.** White-glove pilot onboarding mitigates this; UI is dead-simple by design.

**WhatsApp is the real competitor.** Lebanese shops manage appointments via WhatsApp today. Mawaedi must be meaningfully better, not marginally better. Win narrative: "stop losing money to no-shows and empty slots; show up in your customers' Google searches."

**Lebanon's connectivity and power.** SSR via Next.js makes pages fast on slow connections. Calendar UI tested on intermittent connections.

**Currency volatility.** USD pricing locked. LBP display rate updated via admin setting.

**No-show handling.** Deposits provide an opt-in deterrent. Pilot data tells us if more is needed.

**DST transitions.** Lebanon observes DST. Booking flow refuses appointments during the spring-forward "lost hour" and explicitly resolves the fall-back "duplicated hour" at booking time.

**Subscription billing complexity.** Phase 1 uses manual monthly invoicing via Whish payment links. Automated recurring billing is Phase 2.

**Verification operational load.** Manual verification means founders spend real time visiting/video-calling shops. Plan accordingly.

**Competition.** Lebanon's market is currently empty. Will not stay that way. Move fast.

---

## 12. The First Three Things to Do

1. **Lock the brand identity.** Logo, palette, typography by Week 1. Owned by partner.
2. **Submit the Whish merchant application.** Today. Don't wait for code.
3. **Start visiting shops in Beirut.** This week. Code is not the bottleneck — supply is.

These three are not negotiable and are not blocked by anything. Every day spent waiting on these is a day of compounded delay.
