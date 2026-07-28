# Mawaedi — Frontend Architecture

> Next.js 15 application structure, routing strategy, state management, and patterns.

---

## Tech Stack

| Layer | Choice | Rationale |
|---|---|---|
| Framework | Next.js 15 (App Router) | Server components, SSR, built-in optimization |
| Language | TypeScript (strict mode) | Type safety across the entire stack |
| Styling | Tailwind CSS | Fast iteration, consistent design system |
| UI primitives | shadcn/ui | Accessible, customizable, owned in-tree |
| Forms | React Hook Form + Zod | Type-safe forms with validation |
| Server state | TanStack Query (React Query) | Caching, background refetch, optimistic updates |
| Client state | Zustand (when needed) | Lightweight, minimal API |
| Date handling | date-fns + date-fns-tz | Timezone-aware date operations |
| Animation | Framer Motion (sparingly) | Smooth transitions, respect motion preferences |
| Icons | Lucide React | Tree-shakeable, consistent style |

---

## Project Structure

```
mawaedi/
├── app/                              # Next.js App Router
│   ├── (marketing)/                  # Public marketing pages
│   │   ├── page.tsx                  # Landing
│   │   ├── for-shops/page.tsx        # Shop owner landing
│   │   ├── about/page.tsx
│   │   └── pricing/page.tsx
│   ├── (auth)/                       # Auth flows
│   │   ├── login/page.tsx
│   │   ├── signup/page.tsx
│   │   ├── signup-shop/page.tsx
│   │   ├── verify-email/page.tsx
│   │   ├── reset-password/page.tsx
│   │   └── auth/callback/route.ts
│   ├── (customer)/                   # Customer-facing
│   │   ├── [region]/                 # /beirut/...
│   │   │   ├── page.tsx              # Region landing
│   │   │   └── [shopSlug]/
│   │   │       ├── page.tsx          # Shop profile
│   │   │       └── book/             # Booking flow
│   │   │           ├── page.tsx
│   │   │           ├── service/page.tsx
│   │   │           ├── staff/page.tsx
│   │   │           ├── time/page.tsx
│   │   │           ├── info/page.tsx
│   │   │           └── confirm/page.tsx
│   │   ├── search/page.tsx           # Search results
│   │   ├── account/                  # Customer account
│   │   │   ├── page.tsx
│   │   │   ├── bookings/
│   │   │   ├── favorites/
│   │   │   └── settings/
│   ├── (dashboard)/                  # Shop owner dashboard
│   │   ├── dashboard/
│   │   │   ├── page.tsx              # Dashboard home
│   │   │   ├── calendar/page.tsx
│   │   │   ├── appointments/
│   │   │   ├── services/
│   │   │   ├── staff/
│   │   │   ├── customers/
│   │   │   ├── reviews/
│   │   │   ├── analytics/
│   │   │   ├── settings/
│   │   │   └── billing/
│   │   ├── onboarding/               # Shop onboarding wizard
│   │   │   ├── page.tsx
│   │   │   ├── shop/page.tsx
│   │   │   ├── services/page.tsx
│   │   │   ├── staff/page.tsx
│   │   │   ├── hours/page.tsx
│   │   │   └── review/page.tsx
│   ├── (admin)/                      # Admin app
│   │   ├── admin/
│   │   │   ├── page.tsx
│   │   │   ├── shops/
│   │   │   ├── users/
│   │   │   ├── subscriptions/
│   │   │   ├── fraud/
│   │   │   ├── settings/
│   │   │   ├── audit/
│   │   │   └── team/
│   ├── api/                          # API routes
│   │   ├── webhooks/
│   │   ├── cron/
│   │   └── health/route.ts
│   ├── layout.tsx                    # Root layout
│   ├── globals.css                   # Global styles
│   ├── error.tsx                     # Error boundary
│   ├── not-found.tsx                 # 404
│   └── loading.tsx                   # Suspense fallback
├── components/                       # Shared components
│   ├── ui/                           # shadcn/ui primitives
│   ├── forms/                        # Form components
│   ├── booking/                      # Booking flow components
│   ├── calendar/                     # Calendar components
│   ├── shop/                         # Shop profile components
│   ├── dashboard/                    # Dashboard widgets
│   └── shared/                       # Cross-cutting
├── lib/                              # Utilities and configurations
│   ├── supabase/
│   │   ├── client.ts                 # Browser client
│   │   ├── server.ts                 # Server client (with cookies)
│   │   ├── admin.ts                  # Service role client
│   │   └── middleware.ts             # Auth middleware helper
│   ├── integrations/
│   │   ├── whish.ts
│   │   ├── email.ts
│   │   ├── maps.ts
│   │   └── posthog.ts
│   ├── validation/                   # Zod schemas
│   │   ├── booking.ts
│   │   ├── shop.ts
│   │   └── ...
│   ├── utils/
│   │   ├── format.ts                 # Currency, date formatters
│   │   ├── timezone.ts               # Timezone helpers
│   │   └── ...
│   └── constants.ts
├── hooks/                            # Custom React hooks
│   ├── useUser.ts
│   ├── useShop.ts
│   └── ...
├── types/                            # TypeScript types
│   ├── database.types.ts             # Generated from Supabase
│   ├── api.types.ts
│   └── ...
├── emails/                           # React Email templates
│   ├── booking-confirmation.tsx
│   ├── booking-reminder.tsx
│   └── ...
├── public/                           # Static assets
│   ├── logo.svg
│   ├── og-image.png
│   └── ...
├── styles/                           # Additional CSS
│   └── fonts.css
├── supabase/                         # Supabase config
│   ├── migrations/
│   ├── functions/
│   └── seed.sql
├── tests/                            # Tests
├── middleware.ts                     # Next.js middleware (auth)
├── next.config.js
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

---

## Routing Strategy

### Route Groups

Use Next.js route groups `()` to organize without affecting URLs:

- `(marketing)` — public landing pages, `/`, `/about`, `/pricing`
- `(auth)` — auth flows, `/login`, `/signup`
- `(customer)` — customer-facing app, `/[region]/[shop]`
- `(dashboard)` — shop owner dashboard, `/dashboard/*`
- `(admin)` — admin app, `/admin/*`

### URL Structure

**Customer-facing:**
- `/` — landing page
- `/search?q=...&category=...&region=...` — search results
- `/[region]/[shopSlug]` — shop profile (e.g., `/beirut/bella-beauty`)
- `/[region]/[shopSlug]/book` — booking flow start
- `/account` — customer account home
- `/account/bookings` — booking history
- `/account/bookings/[id]` — booking detail

**Shop owner:**
- `/dashboard` — home
- `/dashboard/calendar` — calendar view
- `/dashboard/services` — services management
- `/dashboard/staff` — staff management
- `/onboarding/*` — first-time setup wizard

**Admin:**
- `/admin` — overview
- `/admin/shops` — shop list
- `/admin/shops/[id]` — shop detail

### Dynamic Routes

```typescript
// app/(customer)/[region]/[shopSlug]/page.tsx
export default async function ShopProfilePage({
  params,
}: {
  params: Promise<{ region: string; shopSlug: string }>;
}) {
  const { region, shopSlug } = await params;
  
  const supabase = await createServerClient();
  const { data: shop } = await supabase
    .from('shops')
    .select(`
      *,
      shop_categories(category),
      services(*),
      staff(*),
      reviews(rating)
    `)
    .eq('city', region)
    .eq('slug', shopSlug)
    .eq('status', 'active')
    .is('deleted_at', null)
    .single();
  
  if (!shop) notFound();
  
  return <ShopProfile shop={shop} />;
}

// Generate static params for top shops at build time
export async function generateStaticParams() {
  const supabase = createServiceRoleClient();
  const { data: shops } = await supabase
    .from('shops')
    .select('city, slug')
    .eq('status', 'active')
    .order('last_active_at', { ascending: false })
    .limit(100);
  
  return shops?.map(s => ({ region: s.city.toLowerCase(), shopSlug: s.slug })) ?? [];
}
```

### Middleware

```typescript
// middleware.ts
import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';

export async function middleware(request: NextRequest) {
  let response = NextResponse.next();
  
  const supabase = createServerClient(/* ... */);
  const { data: { user } } = await supabase.auth.getUser();
  
  const path = request.nextUrl.pathname;
  
  // Protect routes
  if (path.startsWith('/admin') && !user) {
    return NextResponse.redirect(new URL('/login?type=admin', request.url));
  }
  
  if (path.startsWith('/dashboard') && !user) {
    return NextResponse.redirect(new URL(`/login?redirectTo=${path}`, request.url));
  }
  
  if (path.startsWith('/account') && !user) {
    return NextResponse.redirect(new URL(`/login?redirectTo=${path}`, request.url));
  }
  
  // Email verification required for booking
  if (path.match(/\/[^/]+\/[^/]+\/book/) && user && !user.email_confirmed_at) {
    return NextResponse.redirect(new URL('/verify-email', request.url));
  }
  
  return response;
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/dashboard/:path*',
    '/account/:path*',
    '/:region/:shopSlug/book/:path*',
  ],
};
```

---

## Server Components vs Client Components

**Default to server components.** Only use client components when needed for:
- Interactivity (onClick, onChange handlers)
- Browser APIs (localStorage, geolocation)
- Hooks (useState, useEffect)
- Real-time updates

### Server Component Example

```typescript
// app/dashboard/page.tsx — Server Component
import { createServerClient } from '@/lib/supabase/server';
import { DashboardClient } from './dashboard-client';

export default async function DashboardPage() {
  const supabase = await createServerClient();
  
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  
  // Fetch initial data on server
  const { data: stats } = await supabase
    .from('dashboard_stats') // could be a view
    .select('*')
    .single();
  
  // Pass to client component for interactivity
  return <DashboardClient initialStats={stats} userId={user.id} />;
}
```

### Client Component Example

```typescript
// app/dashboard/dashboard-client.tsx
'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';

export function DashboardClient({ initialStats, userId }: Props) {
  const [filter, setFilter] = useState('today');
  
  const { data: stats } = useQuery({
    queryKey: ['dashboard-stats', filter],
    queryFn: () => fetchDashboardStats(filter),
    initialData: initialStats,
  });
  
  return (
    <div>
      <FilterButtons value={filter} onChange={setFilter} />
      <StatsGrid stats={stats} />
    </div>
  );
}
```

---

## Server Actions

For mutations, use Server Actions instead of API routes when possible:

```typescript
// app/dashboard/services/actions.ts
'use server';

import { createServerClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const createServiceSchema = z.object({
  name: z.string().min(2).max(100),
  category: z.enum(['barber', 'hair_salon', 'nails', 'makeup', 'spa']),
  duration_minutes: z.number().int().min(5).max(720),
  price_usd: z.number().nonnegative(),
});

export async function createService(formData: FormData) {
  const parsed = createServiceSchema.parse(Object.fromEntries(formData));
  
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Unauthorized');
  
  // Get user's shop
  const { data: membership } = await supabase
    .from('shop_members')
    .select('shop_id')
    .eq('user_id', user.id)
    .single();
  
  if (!membership) throw new Error('No shop');
  
  const { error } = await supabase
    .from('services')
    .insert({
      shop_id: membership.shop_id,
      ...parsed,
    });
  
  if (error) throw error;
  
  revalidatePath('/dashboard/services');
  return { success: true };
}
```

Use in components:

```typescript
// app/dashboard/services/new/page.tsx
import { createService } from '../actions';

export default function NewServicePage() {
  return (
    <form action={createService}>
      <input name="name" required />
      <input name="duration_minutes" type="number" required />
      <button type="submit">Create</button>
    </form>
  );
}
```

---

## Data Fetching Patterns

### Server-Side Fetching (preferred)

```typescript
// In a server component
const { data, error } = await supabase
  .from('shops')
  .select('*')
  .eq('id', shopId)
  .single();
```

### Client-Side Fetching (TanStack Query)

For data that needs real-time updates or refetching:

```typescript
// hooks/useAppointments.ts
import { useQuery } from '@tanstack/react-query';
import { createBrowserClient } from '@/lib/supabase/client';

export function useAppointments(shopId: string, date: string) {
  const supabase = createBrowserClient();
  
  return useQuery({
    queryKey: ['appointments', shopId, date],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('appointments')
        .select('*, customer:customers(*), service:services(*), staff:staff(*)')
        .eq('shop_id', shopId)
        .gte('starts_at', `${date}T00:00:00`)
        .lt('starts_at', `${date}T23:59:59`);
      
      if (error) throw error;
      return data;
    },
    refetchInterval: 30 * 1000, // refetch every 30 seconds
  });
}
```

### Real-Time Subscriptions

For live updates (calendar, dashboard):

```typescript
// hooks/useRealtimeAppointments.ts
import { useEffect } from 'react';
import { createBrowserClient } from '@/lib/supabase/client';
import { useQueryClient } from '@tanstack/react-query';

export function useRealtimeAppointments(shopId: string) {
  const supabase = createBrowserClient();
  const queryClient = useQueryClient();
  
  useEffect(() => {
    const channel = supabase
      .channel(`shop:${shopId}:appointments`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'appointments',
          filter: `shop_id=eq.${shopId}`,
        },
        () => {
          // Invalidate query to refetch
          queryClient.invalidateQueries({ queryKey: ['appointments', shopId] });
        }
      )
      .subscribe();
    
    return () => {
      supabase.removeChannel(channel);
    };
  }, [shopId, supabase, queryClient]);
}
```

---

## Layouts

### Root Layout

```typescript
// app/layout.tsx
import { Montserrat } from 'next/font/google';
import { Providers } from './providers';

const montserrat = Montserrat({ 
  subsets: ['latin'],
  variable: '--font-montserrat',
});

export const metadata = {
  title: 'Mawaedi — Lebanon\'s booking platform for personal care',
  description: '...',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={montserrat.variable}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

### Dashboard Layout

```typescript
// app/(dashboard)/dashboard/layout.tsx
import { DashboardSidebar } from '@/components/dashboard/sidebar';
import { DashboardHeader } from '@/components/dashboard/header';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  
  return (
    <div className="flex h-screen">
      <DashboardSidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <DashboardHeader user={user} />
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
```

---

## Loading and Error States

### Loading

```typescript
// app/(dashboard)/dashboard/loading.tsx
export default function Loading() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-32 w-full" />
    </div>
  );
}
```

### Error Boundaries

```typescript
// app/(dashboard)/dashboard/error.tsx
'use client';

export default function Error({ 
  error, 
  reset 
}: { 
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="text-center py-16">
      <h2 className="text-xl font-bold mb-2">Something went wrong</h2>
      <p className="text-gray-600 mb-4">{error.message}</p>
      <button onClick={reset} className="btn-primary">Try again</button>
    </div>
  );
}
```

---

## Caching Strategy

### Static Generation (ISR)

Shop profiles are mostly static, regenerate every 5 minutes:

```typescript
// app/[region]/[shopSlug]/page.tsx
export const revalidate = 300; // 5 minutes

export default async function ShopProfilePage({ params }) {
  // ...
}
```

### On-Demand Revalidation

When data changes via Server Action, revalidate affected pages:

```typescript
'use server';
import { revalidatePath, revalidateTag } from 'next/cache';

export async function updateShop(shopId: string, data: ShopUpdate) {
  // Update database
  await supabase.from('shops').update(data).eq('id', shopId);
  
  // Revalidate pages
  revalidatePath(`/${data.city}/${data.slug}`);
  revalidatePath('/dashboard/settings');
}
```

### Cache Tags

```typescript
// Fetching with tags
const data = await fetch(url, { next: { tags: ['shops'] } });

// Revalidate by tag
revalidateTag('shops');
```

---

## Performance Optimization

### Image Optimization

Always use `next/image`:

```typescript
import Image from 'next/image';

<Image 
  src={shop.cover_photo_url}
  alt={shop.name}
  width={1200}
  height={400}
  priority // for above-the-fold images
  className="object-cover w-full h-64"
/>
```

### Font Optimization

Use `next/font` for automatic font optimization:

```typescript
import { Montserrat } from 'next/font/google';

const montserrat = Montserrat({ 
  subsets: ['latin'],
  display: 'swap',
});
```

### Bundle Analysis

```bash
ANALYZE=true npm run build
```

Watch for:
- Large dependencies (chart libraries, date libraries)
- Unused code in client bundles
- Server-only code leaking into client

### Code Splitting

Lazy load heavy components:

```typescript
import dynamic from 'next/dynamic';

const Chart = dynamic(() => import('@/components/Chart'), {
  loading: () => <Skeleton />,
  ssr: false, // if uses browser-only APIs
});
```

---

## Mobile Responsiveness

### Breakpoints (Tailwind defaults)

- `sm`: 640px
- `md`: 768px
- `lg`: 1024px
- `xl`: 1280px
- `2xl`: 1536px

### Mobile-First CSS

Write mobile styles first, then add desktop overrides:

```jsx
<div className="p-4 md:p-8 lg:p-12">
  <h1 className="text-2xl md:text-3xl lg:text-4xl">Heading</h1>
</div>
```

### Touch Targets

Buttons and tappable elements: minimum 44x44px on mobile.

```jsx
<button className="min-h-[44px] min-w-[44px] px-4 py-2">
  Click me
</button>
```

---

## Internationalization Readiness

Even though Phase 1 is English-only, structure code so Arabic and French can be added without refactoring:

### Use logical CSS properties

```jsx
// BAD — won't flip in RTL
<div className="ml-4 pr-2">

// GOOD — flips automatically
<div className="ms-4 pe-2">
```

### Externalize strings

```typescript
// lib/i18n/en.ts
export const en = {
  common: {
    loading: 'Loading...',
    error: 'Something went wrong',
  },
  booking: {
    select_service: 'Select a service',
    select_staff: 'Choose your stylist',
  },
};

// Use in components
import { en } from '@/lib/i18n/en';
<button>{en.booking.select_service}</button>
```

When ready for Arabic, swap to a proper i18n library (next-intl).

### Number and date formatting

```typescript
// lib/utils/format.ts
export function formatCurrency(amount: number, currency = 'USD', locale = 'en-US') {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).format(amount);
}

export function formatDate(date: Date, locale = 'en-US', timeZone = 'Asia/Beirut') {
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);
}
```

---

## Accessibility

### Always include

- Semantic HTML (`<button>`, `<nav>`, `<main>`, etc.)
- ARIA labels for icon buttons
- Alt text for images
- Focus visible styles
- Keyboard navigation support

### Color contrast

Test against WCAG AA: 4.5:1 for normal text, 3:1 for large text.

The brand colors:
- `#204a43` on white: 11.7:1 ✓
- `#76957e` on white: 3.5:1 (large text only)
- `#ba3531` on white: 5.6:1 ✓
- `#e0ab93` on white: 1.9:1 (decorative only, not for text)

### Skip links

```jsx
<a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-0 focus:left-0">
  Skip to main content
</a>
<main id="main">{children}</main>
```

---

## Testing Strategy

(Detailed in `19_Testing_Strategy.md`)

- **Unit tests:** business logic, utilities (Vitest)
- **Component tests:** React Testing Library
- **E2E tests:** critical flows in Playwright
- **Visual regression:** Chromatic or Percy (optional)

---

## SEO

### Metadata

```typescript
// app/[region]/[shopSlug]/page.tsx
import { Metadata } from 'next';

export async function generateMetadata({ params }): Promise<Metadata> {
  const { region, shopSlug } = await params;
  const shop = await getShop(region, shopSlug);
  
  return {
    title: `${shop.name} - ${shop.city} | Mawaedi`,
    description: shop.description,
    openGraph: {
      title: shop.name,
      description: shop.description,
      images: [shop.cover_photo_url],
    },
  };
}
```

### Sitemap

```typescript
// app/sitemap.ts
import { MetadataRoute } from 'next';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = createServiceRoleClient();
  const { data: shops } = await supabase
    .from('shops')
    .select('city, slug, updated_at')
    .eq('status', 'active');
  
  return [
    { url: 'https://mawaedi.com', changeFrequency: 'weekly' },
    ...(shops ?? []).map(shop => ({
      url: `https://mawaedi.com/${shop.city.toLowerCase()}/${shop.slug}`,
      lastModified: shop.updated_at,
      changeFrequency: 'weekly' as const,
    })),
  ];
}
```

### Structured Data

```typescript
// In shop profile page
const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'BeautySalon',
  name: shop.name,
  address: {
    '@type': 'PostalAddress',
    streetAddress: shop.address_line,
    addressLocality: shop.city,
    addressCountry: 'LB',
  },
  geo: {
    '@type': 'GeoCoordinates',
    latitude: shop.latitude,
    longitude: shop.longitude,
  },
  aggregateRating: {
    '@type': 'AggregateRating',
    ratingValue: shop.rating_avg,
    reviewCount: shop.rating_count,
  },
};

return (
  <>
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
    {/* page content */}
  </>
);
```

---

## Common Patterns Reference

- **Authentication state:** `await supabase.auth.getUser()` in server components, `useUser()` hook in client
- **Authorization:** check `shop_members` membership or `admin_users` membership before sensitive operations
- **Form submission:** Server Actions with Zod validation
- **Optimistic updates:** TanStack Query's `useMutation` with `onMutate`
- **Error handling:** error boundaries at route segments, toast notifications for transient errors
- **Loading states:** Suspense + loading.tsx, plus skeleton components for inline loading
