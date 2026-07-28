# Mawaedi — API Reference

> Complete API surface for the Mawaedi application. Endpoints organized by domain. Most data access goes through Supabase's auto-generated REST API; custom endpoints exist for complex operations.

---

## API Architecture

Mawaedi uses three patterns for API endpoints:

1. **Direct Supabase queries** (PostgREST auto-generated) — for simple CRUD operations protected by RLS
2. **Next.js Server Actions** — for forms and mutations that need server-side logic
3. **Next.js Route Handlers** (`app/api/*`) — for webhooks, external integrations, complex flows

**Authentication:** All authenticated endpoints require a valid Supabase session JWT in cookies (handled automatically by SSR client).

**Base URL:**
- Production: `https://mawaedi.com/api`
- Staging: `https://staging.mawaedi.com/api`

---

## Conventions

### Request Format
- JSON body for POST/PUT/PATCH
- Query params for filtering on GET
- Use `Content-Type: application/json`

### Response Format
All responses follow this shape:

```typescript
// Success
{
  data: T,
  error: null
}

// Error
{
  data: null,
  error: {
    code: string,         // 'unauthorized', 'not_found', 'validation_error', etc.
    message: string,      // human-readable
    details?: object      // optional context
  }
}
```

### HTTP Status Codes
- `200` — successful GET/PATCH
- `201` — successful POST (resource created)
- `204` — successful DELETE (no content)
- `400` — validation error
- `401` — not authenticated
- `403` — forbidden (authenticated but not allowed)
- `404` — not found
- `409` — conflict (e.g., duplicate slot)
- `422` — semantically invalid (e.g., booking outside business hours)
- `429` — rate limited
- `500` — server error

### Pagination
List endpoints support pagination:
```
GET /api/shops?page=1&per_page=20
```

Response includes pagination metadata:
```json
{
  "data": [...],
  "pagination": {
    "page": 1,
    "per_page": 20,
    "total": 156,
    "total_pages": 8
  }
}
```

### Filtering
Use query params for filtering:
```
GET /api/shops?category=hair_salon&region=beirut&active=true
```

---

## 1. Auth Endpoints

These are mostly handled by Supabase Auth directly. Custom endpoints handle complex flows.

### POST /api/auth/signup-shop
Create a new shop owner account and shop in a single flow.

**Request:**
```json
{
  "email": "owner@example.com",
  "password": "SecurePass123",
  "full_name": "Sara Khoury",
  "shop": {
    "name": "Bella Beauty",
    "categories": ["hair_salon", "nails"],
    "neighborhood": "Achrafieh",
    "city": "Beirut",
    "region": "beirut",
    "phone": "+96170123456"
  }
}
```

**Response (201):**
```json
{
  "data": {
    "user_id": "uuid",
    "shop_id": "uuid",
    "subscription": {
      "status": "trialing",
      "trial_ends_at": "2026-06-04T00:00:00Z"
    }
  }
}
```

**Errors:** `email_already_exists`, `validation_error`

### POST /api/auth/verify-email
Confirm email using token from email link.

```typescript
// Handled by Supabase via /auth/v1/verify
// Custom callback at /api/auth/callback to set cookies
```

### POST /api/auth/request-magic-link
Send a magic link to user's email.

**Request:**
```json
{ "email": "user@example.com" }
```

---

## 2. Shop Endpoints (Public)

### GET /api/shops
Search and discover active shops. Public endpoint, no auth required.

**Query params:**
- `category` — filter by service category
- `region` — filter by governorate
- `city` — filter by city
- `neighborhood` — filter by neighborhood
- `q` — search query (matches shop name, description)
- `lat` + `lng` + `radius_km` — geographic search
- `verified_only` — boolean, default false
- `page`, `per_page` — pagination
- `sort` — `relevance` (default), `rating`, `distance`, `name`

**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "name": "Bella Beauty",
      "slug": "bella-beauty",
      "city": "Beirut",
      "neighborhood": "Achrafieh",
      "categories": ["hair_salon", "nails"],
      "cover_photo_url": "https://...",
      "rating_avg": 4.7,
      "rating_count": 142,
      "verification_status": "verified",
      "price_range_min": 25.00,
      "price_range_max": 150.00,
      "next_available_slot": "2026-05-06T14:00:00Z"
    }
  ],
  "pagination": { ... }
}
```

### GET /api/shops/:slug
Get full shop details by slug. Public.

**URL:** `/api/shops/beirut/bella-beauty`

**Response:**
```json
{
  "data": {
    "id": "uuid",
    "name": "Bella Beauty",
    "slug": "bella-beauty",
    "description": "...",
    "address_line": "...",
    "neighborhood": "Achrafieh",
    "city": "Beirut",
    "region": "beirut",
    "latitude": 33.8869,
    "longitude": 35.5131,
    "google_maps_url": "...",
    "phone": "+96170123456",
    "email": "...",
    "website_url": "...",
    "instagram_handle": "bellabeauty",
    "tiktok_handle": "...",
    "facebook_handle": "...",
    "cover_photo_url": "...",
    "logo_url": "...",
    "categories": ["hair_salon", "nails"],
    "verification_status": "verified",
    "verified_at": "2026-04-01T...",
    "hours": [
      { "day_of_week": 0, "open_time": "10:00", "close_time": "20:00", "is_closed": false },
      ...
    ],
    "services": [
      {
        "id": "uuid",
        "category": "hair_salon",
        "name": "Cut & Blow Dry",
        "description": "...",
        "duration_minutes": 60,
        "price_usd": 45.00,
        "photo_url": "...",
        "available_addons": [
          { "id": "uuid", "name": "Hair Treatment", "price_usd": 15.00, "duration_minutes": 30 }
        ]
      }
    ],
    "staff": [
      {
        "id": "uuid",
        "name": "Layla",
        "photo_url": "...",
        "bio": "...",
        "specialties": ["balayage", "color"],
        "years_experience": 8,
        "service_ids": ["uuid1", "uuid2"]
      }
    ],
    "reviews_summary": {
      "rating_avg": 4.7,
      "rating_count": 142,
      "rating_distribution": { "5": 100, "4": 30, "3": 8, "2": 2, "1": 2 }
    }
  }
}
```

### GET /api/shops/:slug/availability
Get available time slots for a service.

**Query params:**
- `service_id` (required)
- `staff_id` (optional, "any" if omitted)
- `date_from` (default: today)
- `date_to` (default: today + 14 days)
- `addon_ids` (comma-separated, optional)

**Response:**
```json
{
  "data": {
    "slots": [
      {
        "starts_at": "2026-05-06T10:00:00Z",
        "ends_at": "2026-05-06T11:00:00Z",
        "available_staff": [
          { "staff_id": "uuid", "name": "Layla" },
          { "staff_id": "uuid", "name": "Maya" }
        ]
      },
      ...
    ]
  }
}
```

This endpoint runs the availability calculation engine. See `Mawaedi_Business_Logic.md` for the algorithm.

### GET /api/shops/:slug/reviews
Get published reviews for a shop.

**Query params:** `page`, `per_page`, `sort` (newest, oldest, highest, lowest)

```json
{
  "data": [
    {
      "id": "uuid",
      "rating": 5,
      "comment": "...",
      "customer_name": "Sara K.",
      "staff_name": "Layla",
      "created_at": "...",
      "response": {
        "response": "Thank you Sara!",
        "responded_at": "..."
      }
    }
  ]
}
```

---

## 3. Booking Endpoints

### POST /api/bookings
Create a new appointment.

**Auth:** Required (customer)

**Request:**
```json
{
  "shop_id": "uuid",
  "service_id": "uuid",
  "staff_id": "uuid",  // or null for "any available"
  "starts_at": "2026-05-06T10:00:00Z",
  "addon_ids": ["uuid1", "uuid2"],  // optional
  "customer_notes": "Please use scissors only"
}
```

**Response (201):**
```json
{
  "data": {
    "appointment_id": "uuid",
    "status": "confirmed",  // or "pending_deposit"
    "starts_at": "2026-05-06T10:00:00Z",
    "ends_at": "2026-05-06T11:30:00Z",
    "total_amount_usd": 60.00,
    "deposit_required": false,
    "deposit": null
  }
}
```

If deposit required:
```json
{
  "data": {
    "appointment_id": "uuid",
    "status": "pending_deposit",
    "deposit": {
      "id": "uuid",
      "reference_code": "DEP-2026-001234",
      "amount_usd": 20.00,
      "payment_deadline": "2026-05-08T10:00:00Z",
      "payment_instructions": "Send to OMT account 12345 under name Sara Khoury"
    }
  }
}
```

**Errors:**
- `slot_unavailable` — selected time/staff/resource conflict
- `service_not_bookable` — service is not bookable online
- `outside_business_hours` — selected time is outside shop hours
- `customer_blocked` — customer is blocked by this shop (returns generic message)
- `email_not_verified` — customer email not yet verified
- `validation_error`

### GET /api/bookings
Get current user's appointments.

**Auth:** Required (customer)

**Query params:**
- `status` — filter by status
- `from`, `to` — date range
- `page`, `per_page`

**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "shop": {
        "id": "uuid",
        "name": "Bella Beauty",
        "slug": "bella-beauty",
        "logo_url": "..."
      },
      "service_name": "Cut & Blow Dry",
      "staff_name": "Layla",
      "starts_at": "...",
      "ends_at": "...",
      "status": "confirmed",
      "payment_status": "deposit_paid",
      "total_amount_usd": 60.00,
      "addons": [
        { "name": "Hair Treatment", "price_usd": 15.00 }
      ],
      "deposit": {
        "reference_code": "DEP-2026-001234",
        "status": "confirmed",
        "amount_usd": 20.00
      }
    }
  ]
}
```

### GET /api/bookings/:id
Get full appointment details.

### PATCH /api/bookings/:id/cancel
Cancel an appointment.

**Auth:** Customer (own) or shop member

**Request:**
```json
{ "reason": "Schedule conflict" }
```

**Response:**
```json
{
  "data": {
    "id": "uuid",
    "status": "cancelled",
    "cancelled_at": "...",
    "deposit_refundable": true
  }
}
```

### POST /api/bookings/:id/upload-receipt
Upload deposit receipt.

**Auth:** Required (customer who owns the booking)

**Multipart form data:**
- `file` — image or PDF
- `notes` — optional payment notes

**Response (201):**
```json
{
  "data": {
    "deposit_id": "uuid",
    "status": "awaiting_review",
    "receipt_uploaded_at": "..."
  }
}
```

### POST /api/bookings/:id/reschedule
Request to reschedule an appointment.

**Request:**
```json
{ "new_starts_at": "2026-05-08T14:00:00Z" }
```

---

## 4. Shop Owner Endpoints (Dashboard)

### GET /api/dashboard/today
Today's agenda summary for shop owner.

**Auth:** Required (shop member)

**Headers:** `X-Shop-ID: <uuid>` (which shop, if user manages multiple)

**Response:**
```json
{
  "data": {
    "today_date": "2026-05-05",
    "appointments_count": 14,
    "appointments_completed": 8,
    "appointments_remaining": 6,
    "revenue_today_usd": 420.00,
    "revenue_this_week_usd": 2150.00,
    "next_appointment": {
      "id": "uuid",
      "starts_at": "...",
      "customer_name": "Sara Khoury",
      "service_name": "Cut & Blow Dry",
      "staff_name": "Layla"
    },
    "alerts": [
      { "type": "deposit_pending_review", "count": 2 },
      { "type": "subscription_expiring_soon", "days": 5 }
    ]
  }
}
```

### GET /api/dashboard/calendar
Get appointments for calendar view.

**Query params:**
- `view` — `day` or `week`
- `date` — anchor date (default: today)
- `staff_id` — filter by staff

**Response:**
```json
{
  "data": {
    "date_range": { "from": "2026-05-05", "to": "2026-05-11" },
    "staff": [
      {
        "id": "uuid",
        "name": "Layla",
        "appointments": [
          {
            "id": "uuid",
            "starts_at": "...",
            "ends_at": "...",
            "customer_name": "Sara Khoury",
            "customer_phone": "+961...",
            "service_name": "Cut & Blow Dry",
            "status": "confirmed",
            "payment_status": "deposit_paid",
            "total_amount_usd": 60.00,
            "has_deposit": true,
            "addons_count": 1,
            "notes": "..."
          }
        ],
        "time_off": [
          { "starts_at": "...", "ends_at": "...", "reason": "Lunch" }
        ]
      }
    ]
  }
}
```

### POST /api/dashboard/appointments
Create manual appointment (walk-in or phone booking).

**Request:**
```json
{
  "service_id": "uuid",
  "staff_id": "uuid",
  "starts_at": "...",
  "customer": {
    "id": "uuid"  // existing customer
    // OR
    "name": "John Doe",
    "phone": "+96170...",
    "email": "..."  // optional
  },
  "addon_ids": ["uuid"],
  "shop_notes": "..."
}
```

If a new customer (no `id`), the system:
1. Searches existing customers by phone
2. If match found, returns suggestions to merge
3. Otherwise creates a walk-in customer record

**Response (201):**
```json
{
  "data": {
    "appointment_id": "uuid",
    "customer_id": "uuid",
    "is_existing_customer": true,
    "merge_suggestions": [
      {
        "customer_id": "uuid",
        "name": "John D.",
        "phone": "+96170...",
        "last_visit_at": "..."
      }
    ]
  }
}
```

### PATCH /api/dashboard/appointments/:id
Update an appointment.

**Request:**
```json
{
  "status": "completed",  // or "no_show"
  "shop_notes": "..."
}
```

### POST /api/dashboard/deposits/:id/confirm
Shop confirms deposit payment received.

**Request:**
```json
{ "notes": "Confirmed via OMT, matched amount" }
```

### POST /api/dashboard/deposits/:id/reject
Shop rejects deposit (invalid receipt).

**Request:**
```json
{ "reason": "Receipt amount doesn't match" }
```

### POST /api/dashboard/deposits/:id/refund
Mark deposit as refunded.

### POST /api/dashboard/deposits/:id/extend
Extend deposit deadline.

**Request:**
```json
{ "additional_hours": 24 }
```

---

## 5. Services & Staff Management

### GET /api/dashboard/services
List shop's services.

### POST /api/dashboard/services
Create new service.

**Request:**
```json
{
  "category": "hair_salon",
  "name": "Cut & Blow Dry",
  "description": "...",
  "duration_minutes": 60,
  "buffer_minutes": 10,
  "price_usd": 45.00,
  "is_bookable_online": true,
  "requires_deposit": false,
  "addon_ids": ["uuid1", "uuid2"],
  "staff_ids": ["uuid1", "uuid2"],
  "resource_requirements": [
    { "resource_type": "station", "quantity": 1 }
  ]
}
```

### PATCH /api/dashboard/services/:id
Update service.

### DELETE /api/dashboard/services/:id
Soft-delete service.

### POST /api/dashboard/services/:id/duplicate
Clone service.

### Same patterns for /addons, /staff, /resources

### POST /api/dashboard/staff
Create staff member.

```json
{
  "name": "Layla Hassan",
  "bio": "...",
  "photo_url": "...",
  "specialties": ["balayage", "color"],
  "years_experience": 8,
  "phone": "+961...",
  "email": "...",
  "service_ids": ["uuid1"],
  "hours": [
    { "day_of_week": 0, "start_time": "10:00", "end_time": "18:00" }
  ]
}
```

---

## 6. Customer Management

### GET /api/dashboard/customers
List customers known to this shop.

**Query params:**
- `q` — search by name or phone
- `is_vip`, `is_blocked`, `is_walk_in` — filters
- `sort` — `last_visit`, `total_spent`, `name`

**Response:**
```json
{
  "data": [
    {
      "customer_id": "uuid",
      "full_name": "Sara Khoury",
      "phone": "+961...",
      "email": "...",
      "is_walk_in": false,
      "is_vip": true,
      "is_blocked": false,
      "total_visits": 12,
      "total_spent_usd": 540.00,
      "last_visit_at": "...",
      "no_show_count": 1,
      "notes": "Prefers Layla"
    }
  ]
}
```

### POST /api/dashboard/customers
Create walk-in customer.

### PATCH /api/dashboard/customers/:id
Update customer (notes, VIP status).

### POST /api/dashboard/customers/:id/block
Block customer from this shop.

```json
{ "reason": "Repeated no-shows" }
```

### POST /api/dashboard/customers/:id/unblock

### POST /api/dashboard/customers/merge
Merge walk-in customer into registered customer.

```json
{
  "source_customer_id": "uuid",
  "target_customer_id": "uuid",
  "reason": "Same person, different records"
}
```

---

## 7. Reviews

### GET /api/dashboard/reviews
List reviews for shop.

### POST /api/dashboard/reviews/:id/respond
Respond to a review.

```json
{ "response": "Thank you for your kind words..." }
```

### POST /api/dashboard/reviews/:id/flag
Flag a review for admin review.

```json
{ "reason": "fake", "details": "..." }
```

---

## 8. Subscription & Billing

### GET /api/dashboard/subscription
Get current subscription details.

### POST /api/dashboard/subscription/subscribe
Subscribe to paid plan (after trial).

```json
{
  "billing_period": "monthly"  // or "annual"
}
```

Returns Whish payment link / instructions.

### POST /api/dashboard/subscription/cancel
Cancel subscription (at period end).

```json
{ "reason": "..." }
```

### POST /api/dashboard/subscription/reactivate

### GET /api/dashboard/invoices
List invoices.

### GET /api/dashboard/invoices/:id
Get invoice details. Returns PDF URL.

---

## 9. Analytics

### GET /api/dashboard/analytics/overview
Time period overview.

**Query params:**
- `from`, `to` — date range

**Response:**
```json
{
  "data": {
    "appointments": {
      "total": 145,
      "completed": 132,
      "cancelled": 8,
      "no_shows": 5
    },
    "revenue": {
      "total_usd": 4250.00,
      "average_per_booking_usd": 32.20
    },
    "customers": {
      "total_unique": 87,
      "new": 23,
      "returning": 64
    }
  }
}
```

### GET /api/dashboard/analytics/heatmap
Bookings by hour and day.

### GET /api/dashboard/analytics/staff-performance
Per-staff metrics.

### GET /api/dashboard/analytics/service-performance
Per-service metrics.

### GET /api/dashboard/analytics/customer-insights
Top customers, retention, lifetime value.

---

## 10. Admin Endpoints

### GET /api/admin/overview
Platform-wide metrics.

### GET /api/admin/shops
List all shops with admin filters.

### POST /api/admin/shops/:id/approve
Approve pending shop.

### POST /api/admin/shops/:id/suspend

### POST /api/admin/shops/:id/verify

### GET /api/admin/fraud-flags
Pending fraud review queue.

### POST /api/admin/fraud-flags/:id/resolve

```json
{
  "resolution": "cleared",  // or "confirmed_fraud"
  "notes": "..."
}
```

### GET /api/admin/subscriptions
All subscriptions across platform.

### POST /api/admin/subscriptions/:id/override
Set custom pricing for a shop.

### GET /api/admin/audit-log
Searchable audit log.

### GET /api/admin/team
List admin users.

### POST /api/admin/team/invite
Invite new admin.

```json
{
  "email": "newadmin@mawaedi.com",
  "role": "employee",
  "permissions": { "can_view_financials": true }
}
```

---

## 11. Customer Account

### GET /api/account/profile
Get current user profile.

### PATCH /api/account/profile
Update profile.

### GET /api/account/preferences
Notification preferences.

### PATCH /api/account/preferences

### POST /api/account/delete
Request account deletion.

---

## 12. Webhooks

### POST /api/webhooks/whish
Whish payment confirmations.

**Auth:** HMAC signature verification

```json
{
  "event": "payment.received",
  "transaction_id": "...",
  "amount": 35.00,
  "currency": "USD",
  "reference": "MWD-2026-001234"
}
```

---

## 13. Rate Limits

| Endpoint group | Limit | Window |
|---|---|---|
| Auth (signup, login, reset) | 30 | per hour per IP |
| Booking creation | 10 | per hour per user |
| Receipt upload | 5 | per hour per user |
| Search/discovery | 100 | per minute per IP |
| Dashboard reads | 600 | per minute per user |
| Webhooks | 100 | per minute per source IP |

Implement at the application level using Vercel Edge Config or Upstash Redis.

---

## 14. API Versioning

Phase 1: no versioning (single version, breaking changes communicated to all clients).

Phase 2+ when mobile apps exist: introduce `/api/v1/` prefix and maintain backwards compatibility.

---

## 15. Error Codes Reference

| Code | Description |
|---|---|
| `unauthorized` | 401, no valid session |
| `forbidden` | 403, authenticated but lacks permission |
| `not_found` | 404, resource doesn't exist |
| `validation_error` | 400, request body invalid |
| `slot_unavailable` | 409, booking conflict |
| `customer_blocked` | 403, generic block message |
| `email_not_verified` | 403, must verify email |
| `subscription_expired` | 402, shop subscription expired |
| `payment_required` | 402, action requires payment |
| `rate_limited` | 429, too many requests |
| `service_unavailable` | 503, dependency down (Whish, etc.) |
| `internal_error` | 500, unexpected error |

---

## 16. SDK / Client Library

For internal use, maintain a typed client:

```typescript
// lib/api-client.ts
import { ApiResponse } from './types';

class MawaediClient {
  async getShop(slug: string): Promise<ApiResponse<Shop>> {
    const response = await fetch(`/api/shops/${slug}`);
    return response.json();
  }
  
  async createBooking(data: CreateBookingInput): Promise<ApiResponse<Booking>> {
    const response = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return response.json();
  }
  
  // ... etc
}

export const api = new MawaediClient();
```

This gives type-safe API calls throughout the application.
