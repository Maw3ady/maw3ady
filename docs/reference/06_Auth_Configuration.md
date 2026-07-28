# Mawaedi — Auth Configuration

> Complete authentication setup: providers, email templates, session management, and security policies.

---

## Auth Strategy Overview

Mawaedi uses **Supabase Auth** as the authentication provider. Three user types share the same auth system but are distinguished by associated records in `admin_users`, `shop_members`, and `customers` tables.

**Authentication methods:**
1. Email + password (Phase 1, primary)
2. Google OAuth (Phase 1)
3. Apple Sign-In (Phase 1, required for iOS app store later)
4. Phone OTP (Phase 1.5 — adds Twilio dependency)
5. Magic links (Phase 2 — passwordless option)

**Session strategy:**
- JWT-based sessions
- 1 hour access token expiry
- 30 day refresh token expiry
- Refresh token rotation enabled
- Server-side session validation on all protected routes

---

## 1. Supabase Auth Settings

Navigate to **Authentication → Settings → Auth**:

### Site URL
- Production: `https://mawaedi.com`
- Staging: `https://staging.mawaedi.com`

### Redirect URLs
```
https://mawaedi.com/**
https://staging.mawaedi.com/**
http://localhost:3000/**
http://localhost:3001/** (admin app, if separate)
```

### Email Auth
- **Enable Email Provider:** ON
- **Confirm Email:** ON (email verification required before booking)
- **Secure Email Change:** ON (requires confirmation on both old and new emails)
- **Secure Password Change:** ON (requires re-authentication)

### Password Settings
- **Minimum length:** 8 characters
- **Required character types:** Lowercase + Uppercase + Number (3 of 4)
- **Block known leaked passwords:** ON (uses haveibeenpwned)

### Session Settings
- **JWT expiry:** 3600 seconds (1 hour)
- **Refresh token rotation:** ON
- **Reuse interval:** 10 seconds

### Rate Limits
- **Email signups:** 30 per hour per IP
- **Sign-in attempts:** 30 per hour per IP
- **Password resets:** 30 per hour per IP

These prevent brute force attacks. Adjust if legitimate users hit limits.

### Multi-Factor Authentication
- **Enable MFA (TOTP):** ON for admin users only (Phase 1)
- Required for all admin_users (enforce in application logic)

---

## 2. Google OAuth Setup

### Create Google OAuth App

1. Go to https://console.cloud.google.com
2. Create new project: "Mawaedi"
3. Enable Google+ API and OAuth consent
4. Create OAuth 2.0 credentials
5. **Authorized JavaScript origins:**
   - `https://mawaedi.com`
   - `https://staging.mawaedi.com`
   - `http://localhost:3000`
6. **Authorized redirect URIs:**
   - `https://<your-project>.supabase.co/auth/v1/callback`

### Configure in Supabase

**Authentication → Providers → Google:**
- **Enabled:** ON
- **Client ID:** (from Google Cloud Console)
- **Client Secret:** (from Google Cloud Console)
- **Redirect URL:** Already provided by Supabase, copy to Google Cloud

### OAuth Consent Screen
- **App name:** Mawaedi
- **User support email:** support@mawaedi.com
- **Logo:** Upload Mawaedi logo
- **Application home page:** https://mawaedi.com
- **Privacy policy:** https://mawaedi.com/privacy
- **Terms of service:** https://mawaedi.com/terms
- **Authorized domains:** mawaedi.com
- **Scopes:** email, profile, openid

---

## 3. Apple Sign-In Setup

Required for iOS App Store approval (Phase 3 mobile app), but worth setting up in Phase 1.

### Apple Developer Account Setup

1. Apple Developer Account ($99/year)
2. Register App ID with Sign In with Apple capability
3. Create Services ID (for web)
4. Configure domains and return URLs
5. Generate Sign In with Apple key

### Configure in Supabase

**Authentication → Providers → Apple:**
- **Enabled:** ON
- **Client ID (Services ID):** com.mawaedi.web
- **Secret Key:** Generated key
- **Team ID:** From Apple Developer

---

## 4. Phone OTP (Phase 1.5)

Defer until after MVP launch. When ready:

### Twilio Setup
1. Twilio account
2. Buy a phone number (Lebanese local number ideal: +961...)
3. Get Account SID and Auth Token
4. Register Twilio for SMS in Lebanon (may require business verification)

### Configure in Supabase
**Authentication → Providers → Phone:**
- **Enabled:** ON
- **Provider:** Twilio
- **Account SID:** xxx
- **Auth Token:** xxx
- **Message Service SID:** xxx
- **OTP length:** 6 digits
- **OTP expiry:** 60 seconds

---

## 5. Email Templates

Customize all transactional emails. Navigate to **Authentication → Email Templates**.

### Confirmation Email (signup)

**Subject:** Welcome to Mawaedi - Confirm your email

**Body (HTML):**
```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: 'Montserrat', sans-serif; color: #1a1a1a; max-width: 600px; margin: 0 auto; }
    .header { background: #204a43; color: white; padding: 32px; text-align: center; }
    .content { padding: 32px; background: #ffffff; }
    .button { display: inline-block; background: #ba3531; color: white; padding: 14px 32px; text-decoration: none; border-radius: 6px; font-weight: 600; }
    .footer { padding: 24px; background: #e0ab93; color: #204a43; font-size: 14px; text-align: center; }
  </style>
</head>
<body>
  <div class="header">
    <h1 style="margin: 0; font-size: 28px;">Mawaedi</h1>
  </div>
  <div class="content">
    <h2>Welcome!</h2>
    <p>Thanks for signing up for Mawaedi. Please confirm your email address to start booking appointments.</p>
    <p style="margin: 32px 0;">
      <a href="{{ .ConfirmationURL }}" class="button">Confirm Email</a>
    </p>
    <p style="color: #666; font-size: 14px;">
      Or copy and paste this link into your browser:<br>
      <a href="{{ .ConfirmationURL }}" style="color: #204a43;">{{ .ConfirmationURL }}</a>
    </p>
    <p style="color: #666; font-size: 14px;">
      This link expires in 24 hours. If you didn't create an account, you can safely ignore this email.
    </p>
  </div>
  <div class="footer">
    <p>Mawaedi - Lebanon's booking platform for personal care</p>
    <p><a href="https://mawaedi.com" style="color: #204a43;">mawaedi.com</a></p>
  </div>
</body>
</html>
```

### Magic Link Email

**Subject:** Your Mawaedi sign-in link

```html
<!-- Same template structure -->
<h2>Sign in to Mawaedi</h2>
<p>Click the button below to sign in. No password needed.</p>
<a href="{{ .ConfirmationURL }}" class="button">Sign In</a>
<p>This link expires in 1 hour. If you didn't request this, you can ignore this email.</p>
```

### Password Reset Email

**Subject:** Reset your Mawaedi password

```html
<h2>Reset your password</h2>
<p>We received a request to reset your password. Click the button below to set a new one.</p>
<a href="{{ .ConfirmationURL }}" class="button">Reset Password</a>
<p>This link expires in 1 hour. If you didn't request this, you can safely ignore this email — your password won't change.</p>
```

### Email Change Confirmation

**Subject:** Confirm your new email

```html
<h2>Confirm your new email</h2>
<p>Click below to confirm your new email address for your Mawaedi account.</p>
<a href="{{ .ConfirmationURL }}" class="button">Confirm New Email</a>
```

### Invite User Email

**Subject:** You've been invited to manage {{ .Data.shop_name }} on Mawaedi

```html
<h2>You've been invited</h2>
<p>{{ .Data.inviter_name }} invited you to manage {{ .Data.shop_name }} on Mawaedi.</p>
<a href="{{ .ConfirmationURL }}" class="button">Accept Invitation</a>
```

---

## 6. Authentication Flows

### Customer Signup Flow

```
1. User visits /signup or clicks "Sign Up" during booking
2. User enters: email, password, full_name
3. Submit to Supabase Auth
4. Supabase creates auth.users row
5. Trigger creates user_profiles row
6. Confirmation email sent
7. User clicks link in email
8. Email confirmed, can now book appointments
```

**Code (Next.js):**

```typescript
// app/(auth)/signup/page.tsx
import { createBrowserClient } from '@supabase/ssr';

async function handleSignup(formData: FormData) {
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const { data, error } = await supabase.auth.signUp({
    email: formData.get('email') as string,
    password: formData.get('password') as string,
    options: {
      data: {
        full_name: formData.get('full_name') as string,
      },
      emailRedirectTo: `${window.location.origin}/auth/callback`,
    },
  });

  if (error) {
    // Show error to user
    return { error: error.message };
  }

  return { success: true, message: 'Check your email to confirm your account' };
}
```

### Shop Owner Signup Flow

```
1. User visits /signup-shop
2. Same email/password collection as customer
3. After auth signup, redirect to shop creation wizard
4. Shop wizard collects: shop name, address, categories, etc.
5. On wizard completion, shops row inserted
6. Trigger auto-adds creator as 'owner' in shop_members
7. Trigger creates trialing subscription
8. Status remains 'pending' until admin approval
9. Admin reviews and approves shop
10. Shop becomes 'active'
```

### Sign In Flow

```typescript
async function handleSignIn(formData: FormData) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: formData.get('email') as string,
    password: formData.get('password') as string,
  });

  if (error) return { error: error.message };
  
  // Determine user type and redirect
  const userType = await determineUserType(data.user!.id);
  
  if (userType === 'admin') return redirect('/admin');
  if (userType === 'shop_member') return redirect('/dashboard');
  return redirect('/account');
}

async function determineUserType(userId: string): Promise<string> {
  // Check admin first
  const { data: admin } = await supabase
    .from('admin_users')
    .select('id')
    .eq('user_id', userId)
    .eq('is_active', true)
    .single();
  if (admin) return 'admin';

  // Check shop member
  const { data: shopMember } = await supabase
    .from('shop_members')
    .select('id')
    .eq('user_id', userId)
    .eq('is_active', true)
    .limit(1)
    .single();
  if (shopMember) return 'shop_member';

  return 'customer';
}
```

### OAuth Sign In Flow

```typescript
async function signInWithGoogle() {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
      queryParams: {
        access_type: 'offline',
        prompt: 'consent',
      },
    },
  });
}

async function signInWithApple() {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'apple',
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
    },
  });
}
```

### Auth Callback Handler

```typescript
// app/auth/callback/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/';

  if (code) {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          get: (name) => cookieStore.get(name)?.value,
          set: (name, value, options) => cookieStore.set(name, value, options),
          remove: (name, options) => cookieStore.set(name, '', options),
        },
      }
    );

    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/auth/auth-code-error`);
}
```

### Sign Out

```typescript
async function signOut() {
  await supabase.auth.signOut();
  router.push('/');
}
```

### Password Reset

```typescript
async function requestPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/auth/reset-password`,
  });
  return { error };
}

async function updatePassword(newPassword: string) {
  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });
  return { error };
}
```

---

## 7. Server-Side Auth (Next.js App Router)

### Middleware for protected routes

```typescript
// middleware.ts
import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';

export async function middleware(request: NextRequest) {
  let response = NextResponse.next();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get: (name) => request.cookies.get(name)?.value,
        set: (name, value, options) => {
          response.cookies.set({ name, value, ...options });
        },
        remove: (name, options) => {
          response.cookies.set({ name, value: '', ...options });
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();

  // Protected routes
  const path = request.nextUrl.pathname;
  
  if (path.startsWith('/admin') && !user) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  
  if (path.startsWith('/dashboard') && !user) {
    return NextResponse.redirect(new URL('/login?redirectTo=' + path, request.url));
  }
  
  if (path.startsWith('/account') && !user) {
    return NextResponse.redirect(new URL('/login?redirectTo=' + path, request.url));
  }

  // Email verification required for booking
  if (path.startsWith('/book/') && user && !user.email_confirmed_at) {
    return NextResponse.redirect(new URL('/verify-email', request.url));
  }

  return response;
}

export const config = {
  matcher: ['/admin/:path*', '/dashboard/:path*', '/account/:path*', '/book/:path*'],
};
```

### Server Components

```typescript
// app/dashboard/page.tsx
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const supabase = createServerClient(/* ... */);

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  // Verify shop membership
  const { data: membership } = await supabase
    .from('shop_members')
    .select('shop_id, role')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .single();

  if (!membership) redirect('/onboarding');

  // Render dashboard for the shop
  return <Dashboard shopId={membership.shop_id} role={membership.role} />;
}
```

---

## 8. Admin Authentication

Admins authenticate the same way (email/password), but require additional checks:

```typescript
async function requireAdmin(supabase: SupabaseClient): Promise<AdminUser> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const { data: admin } = await supabase
    .from('admin_users')
    .select('*')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .single();

  if (!admin) throw new Error('Not an admin');
  
  return admin;
}

async function requireOwnerAdmin(supabase: SupabaseClient): Promise<AdminUser> {
  const admin = await requireAdmin(supabase);
  if (!['owner', 'partner'].includes(admin.role)) {
    throw new Error('Owner or partner role required');
  }
  return admin;
}
```

### Admin MFA (TOTP)

Admins must enable TOTP-based 2FA. Force this in the admin onboarding flow:

```typescript
// On first admin login, redirect to MFA setup if not configured
async function checkAdminMFA(supabase: SupabaseClient) {
  const { data: factors } = await supabase.auth.mfa.listFactors();
  
  if (factors.totp.length === 0) {
    redirect('/admin/setup-mfa');
  }
}
```

---

## 9. Session Management

### Refresh Tokens

Tokens auto-refresh every hour. The Supabase client handles this transparently in the browser. For server-side, ensure cookies are set correctly so the next request has the fresh token.

### Session Termination

When a user signs out, the refresh token is revoked. To force-logout a user (e.g., security incident), an admin can:

```sql
-- Revoke all sessions for a user (run as service_role)
delete from auth.refresh_tokens where user_id = '<user-uuid>';
```

This will require the user to sign in again on next request.

### Multiple Devices

Users can be signed in on multiple devices simultaneously. Each device has its own refresh token.

---

## 10. Security Best Practices

### Never expose service_role key

The `service_role` key bypasses all RLS. Use only in server-side code:

```typescript
// GOOD: server-side only
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

// BAD: NEVER do this
const supabase = createClient(URL, SERVICE_ROLE_KEY); // in client component
```

### Validate user identity server-side

Don't trust client-provided user IDs. Always extract from session:

```typescript
// GOOD
const { data: { user } } = await supabase.auth.getUser();
const userId = user?.id;

// BAD
const userId = request.body.userId; // can be spoofed
```

### Rate limiting

Even with Supabase's built-in rate limits, add application-level rate limiting on sensitive endpoints (login, signup, password reset). Use Vercel's Edge Config or a Redis solution.

### Password requirements

Enforce strong passwords:
- Min 8 characters
- Mix of uppercase, lowercase, numbers
- Block known compromised passwords (Supabase has this built in)
- Don't allow password to contain email

### Email enumeration protection

Don't reveal whether an email exists. Login failures should always say "Invalid email or password" — never "User not found" vs "Wrong password".

### CSRF Protection

Next.js App Router with Server Actions has CSRF protection built in. Use Server Actions for all state-changing operations.

### Secure cookies

Supabase Auth sets cookies with `httpOnly`, `secure`, `sameSite=lax`. Don't override these.

---

## 11. Account Recovery

### Forgotten Password
Standard flow via email link.

### Forgotten Email
- Customer support handles manually
- Verify identity via phone, security questions, recent transactions
- Can't be self-serve to prevent abuse

### Account Lockout
After 5 failed login attempts within 15 minutes, lock the account for 1 hour. Implement in application code:

```typescript
// Track failed attempts in a separate table or Redis
async function checkAccountLock(email: string): Promise<boolean> {
  const lockKey = `auth_lock:${email}`;
  // Check Redis or DB for active lock
  // Return true if locked
}
```

---

## 12. Account Deletion

Per privacy laws, users can request account deletion.

### Process
1. User requests deletion via account settings
2. Soft delete: set `deleted_at` on `customers` row
3. Soft delete: invalidate all sessions
4. Email confirmation sent: "Your account has been scheduled for deletion. You have 30 days to cancel."
5. After 30 days, hard delete:
   - `auth.users` row deleted (cascades to user_profiles, customers)
   - Personal data anonymized (replace name, email, phone with placeholders)
   - Appointments are kept (for shop records) but with anonymized customer info

```sql
-- Anonymize a customer (don't hard delete due to FK constraints from appointments)
update customers
set 
  full_name = 'Deleted User',
  phone = '+961000000000',
  email = null,
  date_of_birth = null,
  gender = null,
  user_id = null
where id = '<customer-id>';

-- Then hard-delete the auth user (cascades remove user_profiles)
delete from auth.users where id = '<user-id>';
```

---

## 13. Multi-language Auth

Email templates support templating. Use the `preferred_language` to select the right template:

For Phase 1: All emails in English. Phase 2: Add Arabic and French versions of each template, dispatched based on `user_profiles.preferred_language`.

Implementation: store all templates in a custom table and use Edge Functions to send via Resend (full control over templating).

---

## 14. Auth Verification Checklist

After completing auth setup:

- [ ] Email + password signup works
- [ ] Confirmation email received and confirms correctly
- [ ] Sign in works with confirmed account
- [ ] Sign in fails before confirmation
- [ ] Google OAuth signup/signin works
- [ ] Apple OAuth signup/signin works
- [ ] Password reset email received and works
- [ ] Email change flow works (requires confirmation on both sides)
- [ ] Sessions persist across browser refreshes
- [ ] Sign out clears session
- [ ] Protected routes redirect unauthenticated users
- [ ] Admin login requires admin_users record
- [ ] MFA can be enabled by admins
- [ ] Rate limits prevent brute force
- [ ] All email templates use Mawaedi branding
- [ ] Account deletion flow works end-to-end

---

## 15. Common Auth Issues

**Email confirmation not received:**
- Check spam folder
- Verify Site URL is correct in Supabase
- Verify SMTP settings (using Supabase default or custom?)
- Check Resend/Postmark logs if using custom SMTP

**OAuth callback fails:**
- Verify redirect URLs match exactly (trailing slashes matter)
- Check OAuth app credentials
- Ensure callback route handles error case

**User logged out unexpectedly:**
- Check JWT expiry settings
- Verify refresh token rotation isn't too aggressive
- Look for cookie issues in different browsers

**Session not persisting in Next.js:**
- Verify cookies are being set in middleware
- Check that server components use the SSR client correctly
