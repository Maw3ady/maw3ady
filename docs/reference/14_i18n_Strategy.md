# Mawaedi — Internationalization Strategy

> Plan and infrastructure for multi-language support. Phase 1 launches English-only, but the codebase is structured to add Arabic and French in Phase 2 without major refactoring.

---

## Languages

| Language | Code | Direction | Phase |
|---|---|---|---|
| English | `en` | LTR | Phase 1 |
| Arabic (Lebanese) | `ar` | RTL | Phase 2 |
| French | `fr` | LTR | Phase 2 |

Lebanese Arabic specifically — not Modern Standard Arabic. The dialect matters for natural-feeling copy.

---

## Phase 1 Approach: English with Future-Proof Structure

For Phase 1, all UI text is in English. **Don't hardcode strings inside JSX.** Instead, externalize to a single source file. This makes Phase 2 migration trivial.

### String Externalization

```typescript
// lib/i18n/en.ts
export const en = {
  common: {
    loading: 'Loading...',
    error: 'Something went wrong',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    edit: 'Edit',
    back: 'Back',
    next: 'Next',
    confirm: 'Confirm',
    search: 'Search',
    filter: 'Filter',
  },
  
  auth: {
    sign_in: 'Sign in',
    sign_up: 'Sign up',
    sign_out: 'Sign out',
    email: 'Email',
    password: 'Password',
    forgot_password: 'Forgot password?',
    reset_password: 'Reset password',
    full_name: 'Full name',
    invalid_credentials: 'Invalid email or password',
    email_verification_required: 'Please verify your email to continue',
    welcome_back: 'Welcome back',
    create_account: 'Create your account',
  },
  
  booking: {
    select_service: 'Select a service',
    select_staff: 'Choose your stylist',
    select_time: 'Choose a time',
    your_info: 'Your information',
    review: 'Review your booking',
    confirmation: 'Booking confirmed',
    
    select_any_staff: 'Any available stylist',
    add_addon: 'Add extras',
    duration: 'Duration',
    total: 'Total',
    deposit_required: 'Deposit required',
    no_slots_available: 'No available times',
    
    cancel_booking: 'Cancel booking',
    cancel_confirm: 'Are you sure you want to cancel this booking?',
    cancellation_reason: 'Reason for cancellation (optional)',
  },
  
  dashboard: {
    home: 'Home',
    today: 'Today',
    calendar: 'Calendar',
    appointments: 'Appointments',
    services: 'Services',
    staff: 'Staff',
    customers: 'Customers',
    reviews: 'Reviews',
    analytics: 'Analytics',
    settings: 'Settings',
    billing: 'Billing',
    
    new_appointment: 'New appointment',
    view_all: 'View all',
    todays_revenue: "Today's revenue",
    appointments_today: 'Appointments today',
  },
  
  shop: {
    open_now: 'Open now',
    closed: 'Closed',
    hours: 'Hours',
    location: 'Location',
    contact: 'Contact',
    book_appointment: 'Book appointment',
    verified: 'Verified',
  },
  
  errors: {
    slot_unavailable: 'This time is no longer available',
    customer_blocked: 'Unable to complete this booking. Please contact support.',
    payment_failed: 'Payment could not be processed',
    network_error: 'Connection issue. Please try again.',
    unauthorized: 'Please sign in to continue',
    not_found: 'Page not found',
  },
  
  validation: {
    required: 'This field is required',
    invalid_email: 'Please enter a valid email',
    invalid_phone: 'Please enter a valid phone number',
    password_too_short: 'Password must be at least 8 characters',
    passwords_dont_match: 'Passwords do not match',
  },
} as const;

export type Translations = typeof en;
```

### Type-Safe Translation Function

```typescript
// lib/i18n/index.ts
import { en } from './en';

type DotNotation<T, K extends keyof T = keyof T> = K extends string
  ? T[K] extends Record<string, any>
    ? `${K}.${DotNotation<T[K]>}`
    : K
  : never;

type TranslationKey = DotNotation<typeof en>;

export function t(key: TranslationKey): string {
  const keys = key.split('.');
  let value: any = en;
  for (const k of keys) {
    value = value[k];
    if (value === undefined) {
      console.warn(`Missing translation: ${key}`);
      return key;
    }
  }
  return value;
}

// Usage
import { t } from '@/lib/i18n';
<button>{t('common.save')}</button>
<h1>{t('booking.select_service')}</h1>
```

---

## Phase 2: Full i18n with next-intl

When ready to add Arabic and French, migrate to **next-intl** library. Reasons:
- Built specifically for Next.js App Router
- Server-side rendering support
- Type-safe translation keys
- ICU message format (handles plurals, formatting)

### Migration Steps

1. Install: `npm install next-intl`
2. Create translation files:
   - `messages/en.json`
   - `messages/ar.json`
   - `messages/fr.json`
3. Update routing to include locale: `app/[locale]/...`
4. Add middleware for locale detection
5. Replace `t()` function with `useTranslations()` hook
6. Set HTML `lang` and `dir` attributes dynamically

### Example: After Migration

```typescript
// messages/en.json
{
  "common": { "save": "Save", "cancel": "Cancel" },
  "booking": {
    "select_service": "Select a service",
    "appointments_count": "{count, plural, =0 {No appointments} =1 {1 appointment} other {# appointments}}"
  }
}

// messages/ar.json
{
  "common": { "save": "حفظ", "cancel": "إلغاء" },
  "booking": {
    "select_service": "اختر خدمة",
    "appointments_count": "{count, plural, =0 {لا مواعيد} =1 {موعد واحد} other {# مواعيد}}"
  }
}

// In components
'use client';
import { useTranslations } from 'next-intl';

export default function BookingPage() {
  const t = useTranslations('booking');
  return (
    <h1>{t('select_service')}</h1>
    <p>{t('appointments_count', { count: 5 })}</p>
  );
}
```

---

## RTL (Right-to-Left) Support

Arabic is RTL. CSS must adapt automatically.

### Use Logical Properties (Tailwind)

Instead of:
```jsx
<div className="ml-4 pr-2 text-left">
```

Use:
```jsx
<div className="ms-4 pe-2 text-start">
```

| Physical | Logical | Description |
|---|---|---|
| `ml-4` | `ms-4` | margin-inline-start |
| `mr-4` | `me-4` | margin-inline-end |
| `pl-2` | `ps-2` | padding-inline-start |
| `pr-2` | `pe-2` | padding-inline-end |
| `text-left` | `text-start` | Logical text alignment |
| `text-right` | `text-end` | Logical text alignment |
| `border-l` | `border-s` | Logical border |
| `rounded-l` | `rounded-s` | Logical border-radius |

Tailwind v3.3+ supports all logical properties out of the box.

### HTML Direction

```typescript
// app/[locale]/layout.tsx (Phase 2)
export default async function LocaleLayout({ children, params }) {
  const { locale } = await params;
  const direction = locale === 'ar' ? 'rtl' : 'ltr';
  
  return (
    <html lang={locale} dir={direction}>
      <body>{children}</body>
    </html>
  );
}
```

### Icons and Directional Elements

Some icons (arrows, chevrons) need to flip in RTL. Use CSS:

```css
/* In globals.css */
[dir="rtl"] .flip-rtl {
  transform: scaleX(-1);
}
```

```jsx
<ChevronRight className="flip-rtl" />
```

For icons that don't have semantic direction (heart, star, settings gear), no flip needed.

---

## Number and Date Formatting

Use `Intl` APIs which handle locale-specific formatting:

### Currency

```typescript
// lib/utils/format.ts
export function formatCurrency(
  amount: number,
  currency: 'USD' | 'LBP' = 'USD',
  locale: string = 'en-US'
): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: currency === 'USD' ? 2 : 0,
  }).format(amount);
}

// Examples:
formatCurrency(45.50, 'USD', 'en-US')     // "$45.50"
formatCurrency(45.50, 'USD', 'ar-LB')     // "US$ 45.50" (Arabic numerals if locale supports)
formatCurrency(4500000, 'LBP', 'en-US')   // "LBP 4,500,000"
formatCurrency(45.50, 'USD', 'fr-FR')     // "45,50 $US"
```

### Dates

```typescript
export function formatDate(
  date: Date | string,
  locale: string = 'en-US',
  timeZone: string = 'Asia/Beirut'
): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(d);
}

// Examples:
formatDate('2026-05-15', 'en-US')  // "Friday, May 15, 2026"
formatDate('2026-05-15', 'ar-LB')  // "الجمعة، 15 مايو 2026"
formatDate('2026-05-15', 'fr-FR')  // "vendredi 15 mai 2026"
```

### Time

```typescript
export function formatTime(
  date: Date | string,
  locale: string = 'en-US',
  timeZone: string = 'Asia/Beirut'
): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: locale.startsWith('en'),
  }).format(d);
}

// Examples:
formatTime('2026-05-15T14:30:00Z', 'en-US')  // "5:30 PM"
formatTime('2026-05-15T14:30:00Z', 'ar-LB')  // "5:30 م"
formatTime('2026-05-15T14:30:00Z', 'fr-FR')  // "17:30"
```

### Relative Time

```typescript
export function formatRelative(date: Date, locale: string = 'en-US'): string {
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const diffMs = date.getTime() - Date.now();
  const diffMin = Math.round(diffMs / 60000);
  const diffHour = Math.round(diffMs / 3600000);
  const diffDay = Math.round(diffMs / 86400000);
  
  if (Math.abs(diffMin) < 60) return rtf.format(diffMin, 'minute');
  if (Math.abs(diffHour) < 24) return rtf.format(diffHour, 'hour');
  return rtf.format(diffDay, 'day');
}

// Examples (when date is 2 hours from now):
formatRelative(date, 'en-US')  // "in 2 hours"
formatRelative(date, 'ar-LB')  // "خلال ساعتين"
```

---

## URL Strategy (Phase 2)

When adding locales, use path-based routing:

```
mawaedi.com/         → defaults to /en
mawaedi.com/en/...
mawaedi.com/ar/...
mawaedi.com/fr/...
```

Why path-based:
- SEO-friendly (each language has its own URLs)
- Easy to share links in specific language
- Cleaner than subdomains for our scale

### Locale Detection

Priority order:
1. Explicit URL: `/ar/...` overrides everything
2. User preference (saved in `user_profiles.preferred_language`)
3. `Accept-Language` header from browser
4. Default: English

```typescript
// middleware.ts (Phase 2)
import createMiddleware from 'next-intl/middleware';

export default createMiddleware({
  locales: ['en', 'ar', 'fr'],
  defaultLocale: 'en',
  localePrefix: 'as-needed', // /en/path or /ar/path, but / for default
});
```

---

## Database Considerations

### User Language Preference

`user_profiles.preferred_language` (already in schema) stores user's choice.

When user signs in, set the locale based on their preference. Falls back to URL or browser language.

### Translatable Content

Some content needs to be translatable:
- Shop name, description (provided by shop in their language)
- Service name, description
- Add-on names

For Phase 1: shops enter content in one language. For Phase 2 multi-language content:

**Option A: JSON columns**
```sql
alter table services 
  add column name_translations jsonb default '{}';

-- Store: {"en": "Cut & Blow Dry", "ar": "قص وتجفيف", "fr": "Coupe et Brushing"}
```

**Option B: Translation table**
```sql
create table service_translations (
  service_id uuid references services(id),
  locale text not null,
  name text not null,
  description text,
  primary key (service_id, locale)
);
```

Decision: Phase 2 likely uses Option A (JSON) for simplicity. Defer the decision until then.

### Search Across Languages

When users search "haircut" in English, they should match shops with "قصة شعر" if both translations exist. This requires:
- Multilingual search indexes
- Or, separate search per language

PostgreSQL with `pg_trgm` can handle this with separate columns. Phase 2 concern.

---

## Email Templates

For Phase 2, all transactional emails need translations:

```
emails/
├── booking-confirmation/
│   ├── en.tsx
│   ├── ar.tsx
│   └── fr.tsx
├── booking-reminder/
│   ├── en.tsx
│   ├── ar.tsx
│   └── fr.tsx
└── ...
```

Or use a single template with translation strings:

```typescript
// emails/booking-confirmation.tsx
import { useTranslations } from 'next-intl';

export function BookingConfirmationEmail({ locale, ...data }) {
  const t = useTranslations('emails.booking_confirmation');
  
  return (
    <Html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <Body>
        <Heading>{t('title')}</Heading>
        <Text>{t('greeting', { name: data.customerName })}</Text>
        ...
      </Body>
    </Html>
  );
}
```

---

## Translation Workflow (Phase 2)

### Tools

- **Lokalise** or **Crowdin** for translation management
- Export/import JSON files
- Version control translations alongside code

### Process

1. Developer adds new English string in `messages/en.json`
2. CI uploads new strings to translation tool
3. Translators (potentially community contributors) translate to ar/fr
4. CI downloads completed translations
5. PR to merge translations into `messages/ar.json` and `messages/fr.json`

### Translation Sources

For Mawaedi specifically:
- Hire a Lebanese Arabic translator (not MSA — important distinction)
- French translator for proper Lebanese-French (or Belgian/French France works fine)
- Beauty/wellness vocabulary may need specific localization

---

## RTL Testing Checklist

When Phase 2 launches Arabic:

- [ ] All text reads right-to-left correctly
- [ ] Layouts mirror correctly (sidebar on right, etc.)
- [ ] Forms work correctly (input alignment, label position)
- [ ] Calendar week starts on Sunday (or Saturday for Arabic regions — pick one and stick)
- [ ] Numbers display correctly (Arabic numerals are mostly used in Lebanon, not Eastern Arabic numerals)
- [ ] Icons flip where directional (arrows, chevrons), not where symbolic
- [ ] Mixed-direction content (English words in Arabic sentences) renders correctly
- [ ] Email templates render correctly in RTL email clients
- [ ] Spacing looks balanced (sometimes RTL needs different spacing)
- [ ] All shadcn/ui components support RTL (Radix UI components do by default)

---

## Phase 1 Deliverables (Now)

Even though Phase 1 is English-only, do these now to enable smooth Phase 2:

1. **Externalize all strings** to `lib/i18n/en.ts`
2. **Use logical CSS properties** (`ms-`, `me-`, `text-start`, etc.) everywhere
3. **Use Intl APIs for formatting** (currency, dates, numbers)
4. **Set HTML `lang="en"`** in root layout
5. **Document any non-translatable content** (e.g., brand names, technical IDs)
6. **Test with longer translations** — Arabic and French often take 30% more space than English. Don't constrain UI to English-length text.

This is maybe 5% extra work in Phase 1 for ~80% savings in Phase 2.

---

## Common Pitfalls to Avoid

**Hardcoded strings in JSX.** Even "Cancel" should go through the translation file. The discipline pays off.

**Hardcoded date formats.** `'MM/DD/YYYY'` is American. Use `Intl.DateTimeFormat` instead.

**Truncating text without testing other languages.** A label that fits in English may overflow in Arabic.

**Right-aligned text everywhere.** Use logical alignment so it switches automatically.

**Forgetting alt text and aria-labels.** These need translation too.

**Using flag icons for language switchers.** Flags represent countries, not languages. Use language names: "English", "العربية", "Français".

**Concatenating strings.** Don't do `"You have " + count + " bookings"`. Use ICU format: `t('bookings_count', { count })`.

---

## Phase 2 Migration Plan

When ready to launch Arabic + French:

**Week 1:**
- Install next-intl
- Migrate all `lib/i18n/en.ts` strings to `messages/en.json`
- Add locale-prefixed routing
- Set up middleware

**Week 2-3:**
- Translation work (en → ar, en → fr)
- Test all pages in each language
- Fix RTL layout issues
- Update email templates

**Week 4:**
- QA pass
- Soft launch (announce to existing users)
- Monitor for issues
- Public launch

Estimated total Phase 2 i18n effort: 4 weeks (assuming externalization is done in Phase 1).

If externalization is **not** done in Phase 1: estimated 8-10 weeks. So worth the upfront investment.
