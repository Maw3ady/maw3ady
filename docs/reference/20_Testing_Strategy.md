# Maw3ady — Testing Strategy

> What to test, how to test it, and what tools to use. Calibrated for a solo founder.

---

## Testing Philosophy

For a solo founder with limited time, testing must be **strategic, not exhaustive**. Test:

1. **What's likely to break.** Areas of complex logic.
2. **What's costly when broken.** Anything touching money, data, or trust.
3. **What's hard to manually verify.** Edge cases, calculations.
4. **What you'll change frequently.** Refactor-prone code.

Don't test:
- Trivial code (getters, simple display components)
- External library functionality
- Configuration that rarely changes
- One-off scripts

The goal is **confidence**, not 100% coverage.

---

## Test Pyramid

```
        /\
       /E2E\        Few (10-20)
      /------\      Slow, expensive, high value
     /  Integ \     Some (50-100)
    /----------\    Medium speed, medium value
   /    Unit    \   Many (200-500)
  /--------------\  Fast, cheap, focused
```

For Maw3ady:
- **Unit tests:** 200-300 focused on business logic
- **Integration tests:** 50-100 covering API endpoints and database queries
- **E2E tests:** 10-20 for critical user journeys

---

## Tools

| Type | Tool | Why |
|---|---|---|
| Unit | Vitest | Fast, modern, native ESM |
| React components | Testing Library | User-centric, accessible |
| E2E | Playwright | Cross-browser, fast, reliable |
| Database | Supabase local | Test against real Postgres |
| API mocking | MSW (Mock Service Worker) | Network-level mocking |
| Coverage | Vitest built-in | No additional setup needed |

Install:

```bash
npm install -D vitest @vitejs/plugin-react jsdom
npm install -D @testing-library/react @testing-library/jest-dom @testing-library/user-event
npm install -D @playwright/test
npm install -D msw
```

---

## 1. Unit Tests

### What to Test

**Business logic functions:**
- Availability calculation
- Price calculations
- Date/time helpers
- Validation schemas (Zod)
- Format utilities

**Database functions (logic, not the database itself):**
- Helper functions that compose queries
- Data transformation functions

**Custom hooks:**
- State management hooks
- API hooks

### Example: Availability Calculation

```typescript
// lib/business/availability.test.ts
import { describe, it, expect } from 'vitest';
import { calculateAvailability } from './availability';

describe('calculateAvailability', () => {
  it('returns slots within shop hours', () => {
    const slots = calculateAvailability({
      shop_hours: [{ day_of_week: 0, open_time: '10:00', close_time: '18:00' }],
      staff_hours: [{ staff_id: 'a', day_of_week: 0, start_time: '10:00', end_time: '18:00' }],
      service_duration: 60,
      existing_appointments: [],
      target_date: new Date('2026-06-07'), // Sunday
    });
    
    expect(slots.length).toBeGreaterThan(0);
    expect(slots[0].starts_at.getHours()).toBeGreaterThanOrEqual(10);
    expect(slots[slots.length - 1].ends_at.getHours()).toBeLessThanOrEqual(18);
  });
  
  it('excludes slots conflicting with existing appointments', () => {
    const conflicting = {
      staff_id: 'a',
      starts_at: new Date('2026-06-07T11:00:00'),
      ends_at: new Date('2026-06-07T12:00:00'),
    };
    
    const slots = calculateAvailability({
      shop_hours: [{ day_of_week: 0, open_time: '10:00', close_time: '18:00' }],
      staff_hours: [{ staff_id: 'a', day_of_week: 0, start_time: '10:00', end_time: '18:00' }],
      service_duration: 60,
      existing_appointments: [conflicting],
      target_date: new Date('2026-06-07'),
    });
    
    const conflictingSlot = slots.find(s => 
      s.starts_at.getTime() === conflicting.starts_at.getTime()
    );
    expect(conflictingSlot).toBeUndefined();
  });
  
  it('handles add-on duration correctly', () => {
    const slots = calculateAvailability({
      shop_hours: [{ day_of_week: 0, open_time: '10:00', close_time: '18:00' }],
      staff_hours: [{ staff_id: 'a', day_of_week: 0, start_time: '10:00', end_time: '18:00' }],
      service_duration: 60,
      addon_duration: 30, // total 90 min
      existing_appointments: [],
      target_date: new Date('2026-06-07'),
    });
    
    // Last slot must end by closing time
    const lastSlot = slots[slots.length - 1];
    expect(lastSlot.ends_at.getHours()).toBeLessThanOrEqual(18);
    
    // Duration must be 90 minutes
    const duration = lastSlot.ends_at.getTime() - lastSlot.starts_at.getTime();
    expect(duration).toBe(90 * 60 * 1000);
  });
  
  it('excludes slots during staff time off', () => {
    const slots = calculateAvailability({
      shop_hours: [{ day_of_week: 0, open_time: '10:00', close_time: '18:00' }],
      staff_hours: [{ staff_id: 'a', day_of_week: 0, start_time: '10:00', end_time: '18:00' }],
      staff_time_off: [{
        staff_id: 'a',
        starts_at: new Date('2026-06-07T12:00:00'),
        ends_at: new Date('2026-06-07T13:00:00'),
      }],
      service_duration: 60,
      existing_appointments: [],
      target_date: new Date('2026-06-07'),
    });
    
    const conflictingSlot = slots.find(s => {
      const h = s.starts_at.getHours();
      return h >= 12 && h < 13;
    });
    expect(conflictingSlot).toBeUndefined();
  });
});
```

### Example: Validation Schema

```typescript
// lib/validation/booking.test.ts
import { describe, it, expect } from 'vitest';
import { createBookingSchema } from './booking';

describe('createBookingSchema', () => {
  it('accepts valid booking', () => {
    const result = createBookingSchema.safeParse({
      shop_id: '550e8400-e29b-41d4-a716-446655440000',
      service_id: '550e8400-e29b-41d4-a716-446655440001',
      staff_id: '550e8400-e29b-41d4-a716-446655440002',
      starts_at: '2026-06-07T14:00:00Z',
      customer_notes: 'Please use scissors only',
    });
    expect(result.success).toBe(true);
  });
  
  it('rejects invalid UUID', () => {
    const result = createBookingSchema.safeParse({
      shop_id: 'not-a-uuid',
      service_id: '550e8400-e29b-41d4-a716-446655440001',
      starts_at: '2026-06-07T14:00:00Z',
    });
    expect(result.success).toBe(false);
  });
  
  it('rejects past datetime', () => {
    // Implementation in schema or in business logic
    // Test reflects whichever location enforces this
  });
  
  it('allows null staff_id (any available)', () => {
    const result = createBookingSchema.safeParse({
      shop_id: '550e8400-e29b-41d4-a716-446655440000',
      service_id: '550e8400-e29b-41d4-a716-446655440001',
      staff_id: null,
      starts_at: '2026-06-07T14:00:00Z',
    });
    expect(result.success).toBe(true);
  });
  
  it('rejects notes longer than 500 chars', () => {
    const result = createBookingSchema.safeParse({
      shop_id: '550e8400-e29b-41d4-a716-446655440000',
      service_id: '550e8400-e29b-41d4-a716-446655440001',
      starts_at: '2026-06-07T14:00:00Z',
      customer_notes: 'x'.repeat(501),
    });
    expect(result.success).toBe(false);
  });
});
```

### Example: Format Utility

```typescript
// lib/utils/format.test.ts
import { describe, it, expect } from 'vitest';
import { formatCurrency, formatDate, formatTime } from './format';

describe('formatCurrency', () => {
  it('formats USD with 2 decimals', () => {
    expect(formatCurrency(45.5, 'USD', 'en-US')).toBe('$45.50');
  });
  
  it('formats LBP without decimals', () => {
    expect(formatCurrency(4500000, 'LBP', 'en-US')).toBe('LBP 4,500,000');
  });
});

describe('formatTime', () => {
  it('formats in Beirut timezone', () => {
    // 14:30 UTC = 16:30 Beirut (EET) or 17:30 (EEST, summer)
    const date = new Date('2026-06-07T14:30:00Z');
    const result = formatTime(date, 'en-US', 'Asia/Beirut');
    expect(result).toMatch(/[45]:30\s?(PM|pm)/);
  });
});
```

### Coverage Goal

Focus on:
- **High-value logic:** availability, pricing, deposits, fraud detection
- **Easy-to-break code:** date math, timezone handling, calculations
- **Public utilities:** format functions, validation schemas

Don't aim for 100% coverage. Aim for confidence in critical paths.

Target: 70-80% coverage on `lib/` directories.

---

## 2. Component Tests

### What to Test

**User interactions:**
- Form submission
- Validation feedback
- Conditional rendering based on state

**Accessibility:**
- Keyboard navigation
- ARIA labels
- Screen reader-friendly content

**Don't test:**
- Pixel-perfect appearance (visual regression tools handle this)
- Trivial display components
- Third-party library internals

### Example: Login Form

```typescript
// app/(auth)/login/login-form.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginForm } from './login-form';

describe('LoginForm', () => {
  it('shows validation errors for empty submit', async () => {
    const user = userEvent.setup();
    render(<LoginForm />);
    
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    
    expect(screen.getByText(/email is required/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
  });
  
  it('shows error for invalid email', async () => {
    const user = userEvent.setup();
    render(<LoginForm />);
    
    await user.type(screen.getByLabelText(/email/i), 'not-an-email');
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    
    expect(await screen.findByText(/invalid email/i)).toBeInTheDocument();
  });
  
  it('submits form with valid input', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<LoginForm onSubmit={onSubmit} />);
    
    await user.type(screen.getByLabelText(/email/i), 'test@example.com');
    await user.type(screen.getByLabelText(/password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    
    expect(onSubmit).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'password123',
    });
  });
});
```

### Example: Service Card

```typescript
// components/shop/service-card.test.tsx
import { render, screen } from '@testing-library/react';
import { ServiceCard } from './service-card';

describe('ServiceCard', () => {
  const mockService = {
    id: 'abc',
    name: 'Cut & Blow Dry',
    description: 'Includes shampoo and styling',
    duration_minutes: 60,
    price_usd: 45,
    photo_url: null,
    requires_deposit: false,
  };
  
  it('renders service info', () => {
    render(<ServiceCard service={mockService} />);
    
    expect(screen.getByText('Cut & Blow Dry')).toBeInTheDocument();
    expect(screen.getByText(/\$45/)).toBeInTheDocument();
    expect(screen.getByText('60 min')).toBeInTheDocument();
  });
  
  it('shows deposit required badge when applicable', () => {
    render(<ServiceCard service={{ ...mockService, requires_deposit: true }} />);
    expect(screen.getByText(/deposit required/i)).toBeInTheDocument();
  });
  
  it('applies selected styles when selected prop is true', () => {
    const { container } = render(<ServiceCard service={mockService} selected />);
    const card = container.firstChild as HTMLElement;
    expect(card.className).toContain('border-primary');
  });
});
```

---

## 3. Integration Tests

### What to Test

**API endpoints:**
- Authentication required where needed
- Input validation works
- Business logic produces correct database state
- Error handling

**Database interactions:**
- RLS policies (security)
- Complex queries (joins, aggregates)
- Stored procedures

### Setup: Test Database

Use Supabase local for integration tests:

```bash
# Start local Supabase (fresh DB each test run)
supabase start

# Get connection details
supabase status
```

In test setup:

```typescript
// tests/setup.ts
import { createClient } from '@supabase/supabase-js';

export const testSupabase = createClient(
  process.env.SUPABASE_LOCAL_URL!,
  process.env.SUPABASE_LOCAL_SERVICE_ROLE_KEY!
);

beforeEach(async () => {
  // Reset to clean state
  await testSupabase.rpc('reset_test_db');
});
```

### Example: Booking Creation API

```typescript
// app/api/bookings/route.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { testSupabase, createTestUser, createTestShop, createTestService } from '@/tests/helpers';

describe('POST /api/bookings', () => {
  let shopId: string;
  let serviceId: string;
  let staffId: string;
  let customerId: string;
  let userToken: string;
  
  beforeEach(async () => {
    // Set up test data
    const shop = await createTestShop();
    shopId = shop.id;
    
    const service = await createTestService(shopId, {
      duration_minutes: 60,
      price_usd: 45,
    });
    serviceId = service.id;
    
    const { user, token } = await createTestUser({ user_type: 'customer' });
    userToken = token;
    customerId = user.id;
  });
  
  it('creates a booking successfully', async () => {
    const response = await fetch('/api/bookings', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${userToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        shop_id: shopId,
        service_id: serviceId,
        staff_id: staffId,
        starts_at: '2026-06-07T14:00:00Z',
      }),
    });
    
    expect(response.status).toBe(201);
    const { data } = await response.json();
    expect(data.appointment_id).toBeDefined();
    expect(data.status).toBe('confirmed');
    expect(data.total_amount_usd).toBe(45);
  });
  
  it('rejects double-booking', async () => {
    // Create first booking
    await fetch('/api/bookings', {
      method: 'POST',
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({
        shop_id: shopId,
        service_id: serviceId,
        staff_id: staffId,
        starts_at: '2026-06-07T14:00:00Z',
      }),
    });
    
    // Attempt overlapping booking
    const response = await fetch('/api/bookings', {
      method: 'POST',
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({
        shop_id: shopId,
        service_id: serviceId,
        staff_id: staffId,
        starts_at: '2026-06-07T14:30:00Z',
      }),
    });
    
    expect(response.status).toBe(409);
    const { error } = await response.json();
    expect(error.code).toBe('slot_unavailable');
  });
  
  it('requires authentication', async () => {
    const response = await fetch('/api/bookings', {
      method: 'POST',
      body: JSON.stringify({ /* ... */ }),
    });
    expect(response.status).toBe(401);
  });
  
  it('blocks bookings for blocked customers', async () => {
    // Block customer in shop_customers
    await testSupabase.from('shop_customers').insert({
      shop_id: shopId,
      customer_id: customerId,
      is_blocked: true,
      blocked_reason: 'Test block',
    });
    
    const response = await fetch('/api/bookings', {
      method: 'POST',
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ /* ... */ }),
    });
    
    expect(response.status).toBe(403);
    const { error } = await response.json();
    expect(error.code).toBe('customer_blocked');
    // Important: error message is GENERIC (doesn't reveal reason)
    expect(error.message).not.toContain('block');
  });
});
```

### Example: RLS Policy Verification

```typescript
// tests/rls/shops.test.ts
import { describe, it, expect } from 'vitest';
import { createTestUser } from '@/tests/helpers';

describe('Shops RLS', () => {
  it('anonymous can view active shops', async () => {
    const supabase = createClient(URL, ANON_KEY); // no auth
    const { data, error } = await supabase
      .from('shops')
      .select('*')
      .eq('status', 'active');
    
    expect(error).toBeNull();
    expect(data).toBeDefined();
  });
  
  it('anonymous cannot view pending shops', async () => {
    const supabase = createClient(URL, ANON_KEY);
    const { data } = await supabase
      .from('shops')
      .select('*')
      .eq('status', 'pending');
    
    expect(data?.length).toBe(0);
  });
  
  it('shop owner can view their own pending shop', async () => {
    const { user, token } = await createTestUser();
    const shop = await createPendingShop(user.id);
    
    const supabase = createClient(URL, ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    
    const { data } = await supabase
      .from('shops')
      .select('*')
      .eq('id', shop.id);
    
    expect(data?.length).toBe(1);
  });
  
  it('shop owner cannot view other pending shops', async () => {
    const { user: owner1, token: token1 } = await createTestUser();
    const { user: owner2 } = await createTestUser();
    
    const shop1 = await createPendingShop(owner1.id);
    const shop2 = await createPendingShop(owner2.id);
    
    const supabase = createClient(URL, ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${token1}` } },
    });
    
    const { data } = await supabase
      .from('shops')
      .select('*')
      .in('id', [shop1.id, shop2.id]);
    
    expect(data?.length).toBe(1);
    expect(data?.[0].id).toBe(shop1.id);
  });
});
```

---

## 4. End-to-End Tests

### What to Test

**Critical user journeys end-to-end:**
- Customer signup → first booking → completion
- Shop signup → onboarding → first appointment → first paid month
- Booking cancellation
- Deposit upload and confirmation
- Subscription payment flow (sandbox)

### Setup: Playwright

```typescript
// playwright.config.ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  workers: 4,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
    { name: 'mobile', use: { browserName: 'chromium', viewport: { width: 375, height: 812 } } },
  ],
});
```

### Example: Customer Booking Flow

```typescript
// tests/e2e/customer-booking.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Customer booking flow', () => {
  test('new customer can book an appointment', async ({ page }) => {
    // Visit shop profile
    await page.goto('/beirut/test-shop');
    await expect(page.getByRole('heading', { name: /test shop/i })).toBeVisible();
    
    // Click book
    await page.getByRole('button', { name: /book/i }).click();
    
    // Select service
    await page.getByRole('button', { name: /cut & blow dry/i }).click();
    await page.getByRole('button', { name: /continue/i }).click();
    
    // Select any staff
    await page.getByRole('button', { name: /any available/i }).click();
    await page.getByRole('button', { name: /continue/i }).click();
    
    // Select time
    await page.locator('[data-time-slot]').first().click();
    await page.getByRole('button', { name: /continue/i }).click();
    
    // Sign up (or login)
    await page.getByLabel(/email/i).fill('e2e-test@example.com');
    await page.getByLabel(/password/i).fill('TestPass123!');
    await page.getByLabel(/full name/i).fill('E2E Test User');
    await page.getByRole('button', { name: /create account/i }).click();
    
    // Confirm booking
    await expect(page.getByText(/booking confirmed/i)).toBeVisible({ timeout: 10000 });
    
    // Verify appointment appears in account
    await page.goto('/account/bookings');
    await expect(page.getByText(/test shop/i)).toBeVisible();
  });
});
```

### Example: Shop Owner Flow

```typescript
// tests/e2e/shop-owner.spec.ts
test('shop owner can create a manual appointment', async ({ page }) => {
  // Login as shop owner
  await page.goto('/login');
  await page.getByLabel(/email/i).fill('shop-test@example.com');
  await page.getByLabel(/password/i).fill('TestPass123!');
  await page.getByRole('button', { name: /sign in/i }).click();
  
  // Navigate to calendar
  await page.waitForURL(/dashboard/);
  await page.getByRole('link', { name: /calendar/i }).click();
  
  // Open new appointment modal
  await page.getByRole('button', { name: /new appointment/i }).click();
  
  // Fill form
  await page.getByLabel(/service/i).selectOption({ label: 'Cut & Blow Dry' });
  await page.getByLabel(/staff/i).selectOption({ index: 1 });
  await page.getByLabel(/date/i).fill('2026-06-15');
  await page.getByLabel(/time/i).fill('14:00');
  await page.getByLabel(/customer name/i).fill('Walk-in Test');
  await page.getByLabel(/phone/i).fill('+96170123456');
  await page.getByRole('button', { name: /create/i }).click();
  
  // Verify appears in calendar
  await expect(page.getByText('Walk-in Test')).toBeVisible();
});
```

### Critical E2E Tests to Have

1. **Customer signup + first booking**
2. **Shop signup + onboarding completion**
3. **Login flows (email, Google, Apple)**
4. **Booking cancellation by customer**
5. **Booking cancellation by shop**
6. **Deposit upload + shop confirmation**
7. **Review submission**
8. **Subscription payment (sandbox)**
9. **Account deletion**
10. **Data export request**

---

## 5. Test Data Management

### Fixtures

```typescript
// tests/fixtures/shops.ts
export const testShops = {
  active: {
    id: '00000000-0000-0000-0000-000000000001',
    name: 'Test Active Shop',
    status: 'active',
    // ...
  },
  pending: {
    id: '00000000-0000-0000-0000-000000000002',
    name: 'Test Pending Shop',
    status: 'pending',
    // ...
  },
};
```

### Test Helpers

```typescript
// tests/helpers/index.ts
export async function createTestUser(opts?: { user_type?: 'customer' | 'shop_owner' | 'admin' }) {
  const email = `test-${Date.now()}@example.com`;
  const password = 'TestPass123!';
  
  const { data } = await testSupabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  
  return { user: data.user, password, email };
}

export async function createTestShop(ownerId?: string) {
  // ... create shop
}

export async function createTestAppointment(shopId: string, customerId: string) {
  // ... create appointment
}
```

### Reset Between Tests

```sql
-- Test reset function
create or replace function reset_test_db()
returns void
language plpgsql
security definer
as $$
begin
  -- Truncate test data (preserves schema)
  truncate appointments cascade;
  truncate customers cascade;
  truncate services cascade;
  truncate staff cascade;
  truncate shops cascade;
  truncate user_profiles cascade;
  delete from auth.users where email like 'test-%@example.com';
end;
$$;
```

---

## 6. CI/CD Integration

Run tests in GitHub Actions on every PR:

```yaml
# .github/workflows/test.yml
name: Tests

on: [pull_request, push]

jobs:
  unit-and-integration:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
      - run: npm run test
      - run: npm run test:integration
        env:
          SUPABASE_LOCAL_URL: ${{ secrets.SUPABASE_TEST_URL }}
          SUPABASE_LOCAL_SERVICE_ROLE_KEY: ${{ secrets.SUPABASE_TEST_KEY }}
  
  e2e:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm ci
      - run: npx playwright install --with-deps
      - run: npm run build
      - run: npm run test:e2e
        env:
          BASE_URL: http://localhost:3000
      - uses: actions/upload-artifact@v4
        if: failure()
        with:
          name: playwright-report
          path: playwright-report/
```

Tests must pass before merging.

---

## 7. Manual Testing

Some things are easier to test manually:

### Smoke Test Checklist (Before Each Production Deploy)

- [ ] Can I sign up as a new customer?
- [ ] Can I log in as an existing customer?
- [ ] Can I view a shop profile?
- [ ] Can I start a booking?
- [ ] Can I view my account?
- [ ] Can I log in as a shop owner?
- [ ] Does my dashboard load?
- [ ] Does my calendar load?
- [ ] Can I create a manual appointment?
- [ ] Can I view services?

This takes 10 minutes and catches deployment issues automated tests might miss.

### Real Device Testing

Periodically test on:
- iPhone (latest Safari)
- Android (latest Chrome)
- Desktop Safari (Mac)
- Desktop Chrome (Windows)
- Desktop Firefox

Pay attention to:
- Touch interactions
- Form input
- Photo uploads
- Calendar interactions
- Performance on slower devices

---

## 8. Performance Testing

### Tools

- **Lighthouse:** built into Chrome DevTools
- **Vercel Speed Insights:** real-user data
- **Web Vitals extension:** browser extension

### Targets

| Metric | Target |
|---|---|
| LCP (Largest Contentful Paint) | < 2.5s |
| INP (Interaction to Next Paint) | < 200ms |
| CLS (Cumulative Layout Shift) | < 0.1 |
| First page load | < 3s on 3G |
| Booking flow | < 5s end-to-end |

### Load Testing (Pre-Launch)

Before major launch:

```bash
# Using k6
k6 run load-test.js
```

```javascript
// load-test.js
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '2m', target: 50 },    // ramp up to 50 users
    { duration: '5m', target: 50 },    // stay at 50
    { duration: '2m', target: 100 },   // spike to 100
    { duration: '5m', target: 100 },   // stay at 100
    { duration: '2m', target: 0 },     // ramp down
  ],
};

export default function () {
  // Browse shops
  http.get('https://maw3ady.com/');
  http.get('https://maw3ady.com/beirut/sample-shop');
  
  sleep(1);
}
```

Watch for:
- Response time degradation under load
- Error rate increases
- Database connection exhaustion
- Vercel function timeouts

---

## 9. Accessibility Testing

### Automated

```typescript
// In Playwright tests
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('homepage is accessible', async ({ page }) => {
  await page.goto('/');
  const accessibilityScanResults = await new AxeBuilder({ page }).analyze();
  expect(accessibilityScanResults.violations).toEqual([]);
});
```

### Manual

- Tab through every form using only keyboard
- Use screen reader (VoiceOver on Mac, NVDA on Windows)
- Check color contrast at https://webaim.org/resources/contrastchecker/
- Verify focus indicators are visible
- Confirm error messages are read by screen readers

---

## 10. Test-Driven Development (TDD)

For complex business logic, consider TDD:

1. Write a failing test for the expected behavior
2. Write minimal code to make it pass
3. Refactor while keeping tests green

Good candidates for TDD:
- Availability calculation
- Deposit lifecycle state transitions
- Pricing calculations with discounts
- Fraud detection rules

Not necessary for:
- Simple CRUD endpoints
- Display components
- Configuration

---

## 11. Mutation Testing (Advanced)

For Phase 2+ when test suite matures:

```bash
npm install -D @stryker-mutator/core @stryker-mutator/vitest-runner
```

Mutation testing verifies that your tests actually catch bugs by introducing artificial mutations and checking if tests fail.

Skip for Phase 1. Add when test suite is mature and you want higher confidence.

---

## 12. Testing Mindset

**Tests are documentation.** A good test suite shows how the code is meant to work.

**Test the contract, not the implementation.** Tests should still pass after refactoring.

**One assertion per concept, not per test.** Tests can have multiple `expect` calls if they verify the same concept.

**Setup should be cheap.** Slow test setup discourages writing tests.

**Failure messages should be clear.** When a test fails, you should immediately understand why.

**Don't test framework code.** Trust that React, Next.js, etc. work.

**Bug found = test written.** Every bug becomes a test to prevent regression.

---

## 13. Coverage Goals

| Area | Coverage Goal |
|---|---|
| Business logic (`lib/business/`) | 80%+ |
| Validation schemas (`lib/validation/`) | 90%+ |
| API endpoints | 70%+ (critical paths 100%) |
| Components | 50%+ (interactive components 80%+) |
| Pages | 20%+ (E2E tests cover the rest) |
| Utilities (`lib/utils/`) | 80%+ |

Don't chase 100% coverage. Chase confidence.

---

## 14. Verification Checklist

Test infrastructure readiness:

- [ ] Vitest configured and running
- [ ] React Testing Library installed
- [ ] Playwright installed and configured
- [ ] Local Supabase running for integration tests
- [ ] Test data fixtures created
- [ ] CI workflow runs all tests on PRs
- [ ] Coverage reports generated
- [ ] At least 5 critical E2E tests written
- [ ] Smoke test checklist documented
- [ ] Performance budgets defined
- [ ] Accessibility tests in E2E
