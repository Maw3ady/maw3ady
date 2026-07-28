# Mawaedi — Supabase Storage Buckets

> Complete configuration for all storage buckets, including RLS policies, file size limits, and allowed MIME types.

---

## Buckets Overview

| Bucket | Visibility | Max File Size | Purpose |
|---|---|---|---|
| `shop-photos` | Public | 5 MB | Shop cover photos and logos |
| `staff-photos` | Public | 5 MB | Staff member photos |
| `service-photos` | Public | 5 MB | Service photos |
| `addon-photos` | Public | 5 MB | Add-on photos |
| `customer-avatars` | Public | 2 MB | Customer profile pictures |
| `deposit-receipts` | **Private** | 5 MB | Customer-uploaded payment receipts |
| `verification-documents` | **Private** | 10 MB | Shop business verification documents |

---

## Creating Buckets

In Supabase Dashboard → Storage, click "New bucket" for each. Or via SQL:

```sql
-- Run as service_role
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('shop-photos', 'shop-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('staff-photos', 'staff-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('service-photos', 'service-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('addon-photos', 'addon-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('customer-avatars', 'customer-avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('deposit-receipts', 'deposit-receipts', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('verification-documents', 'verification-documents', false, 10485760, array['image/jpeg', 'image/png', 'application/pdf']);
```

---

## File Path Conventions

All buckets follow this path structure:

```
<bucket>/<scope>/<entity-id>/<filename>

Examples:
shop-photos/shops/123e4567-e89b-12d3-a456-426614174000/cover.jpg
staff-photos/shops/123e4567/staff/abc-def/profile.jpg
service-photos/shops/123e4567/services/xyz-789/photo.jpg
deposit-receipts/deposits/dep-id/receipt.jpg
customer-avatars/customers/customer-id/avatar.jpg
verification-documents/shops/123e4567/business-license.pdf
```

The path includes the parent entity's UUID, which is what RLS policies use to enforce access.

---

## RLS Policies for Storage

### shop-photos (public bucket)

```sql
-- Anyone can view (public bucket)
create policy "Public can view shop photos"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'shop-photos');

-- Shop members can upload to their shop's folder
create policy "Shop members upload shop photos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'shop-photos'
    and (storage.foldername(name))[1] = 'shops'
    and is_shop_owner_or_manager(((storage.foldername(name))[2])::uuid)
  );

-- Shop members can delete their photos
create policy "Shop members delete shop photos"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'shop-photos'
    and (storage.foldername(name))[1] = 'shops'
    and is_shop_owner_or_manager(((storage.foldername(name))[2])::uuid)
  );

-- Shop members can update (replace) photos
create policy "Shop members update shop photos"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'shop-photos'
    and (storage.foldername(name))[1] = 'shops'
    and is_shop_owner_or_manager(((storage.foldername(name))[2])::uuid)
  );

-- Admins manage all
create policy "Admins manage shop photos"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'shop-photos' and is_admin())
  with check (bucket_id = 'shop-photos' and is_admin());
```

### staff-photos (public bucket)

```sql
create policy "Public can view staff photos"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'staff-photos');

-- Path structure: staff-photos/shops/<shop_id>/staff/<staff_id>/filename
create policy "Shop members upload staff photos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'staff-photos'
    and (storage.foldername(name))[1] = 'shops'
    and is_shop_owner_or_manager(((storage.foldername(name))[2])::uuid)
  );

create policy "Shop members manage staff photos"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'staff-photos'
    and (storage.foldername(name))[1] = 'shops'
    and is_shop_owner_or_manager(((storage.foldername(name))[2])::uuid)
  );

create policy "Admins manage staff photos"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'staff-photos' and is_admin())
  with check (bucket_id = 'staff-photos' and is_admin());
```

### service-photos and addon-photos (public buckets)

Same pattern as staff-photos. Apply analogous policies for both:

```sql
create policy "Public can view service photos"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'service-photos');

create policy "Shop members manage service photos"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'service-photos'
    and (storage.foldername(name))[1] = 'shops'
    and is_shop_owner_or_manager(((storage.foldername(name))[2])::uuid)
  )
  with check (
    bucket_id = 'service-photos'
    and (storage.foldername(name))[1] = 'shops'
    and is_shop_owner_or_manager(((storage.foldername(name))[2])::uuid)
  );

create policy "Admins manage service photos"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'service-photos' and is_admin())
  with check (bucket_id = 'service-photos' and is_admin());

-- Repeat for addon-photos
create policy "Public can view addon photos"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'addon-photos');

create policy "Shop members manage addon photos"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'addon-photos'
    and (storage.foldername(name))[1] = 'shops'
    and is_shop_owner_or_manager(((storage.foldername(name))[2])::uuid)
  )
  with check (
    bucket_id = 'addon-photos'
    and (storage.foldername(name))[1] = 'shops'
    and is_shop_owner_or_manager(((storage.foldername(name))[2])::uuid)
  );

create policy "Admins manage addon photos"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'addon-photos' and is_admin())
  with check (bucket_id = 'addon-photos' and is_admin());
```

### customer-avatars (public bucket)

```sql
create policy "Public can view avatars"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'customer-avatars');

-- Path: customer-avatars/customers/<user_id>/avatar.jpg
create policy "Users upload own avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'customer-avatars'
    and (storage.foldername(name))[1] = 'customers'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

create policy "Users manage own avatar"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'customer-avatars'
    and (storage.foldername(name))[1] = 'customers'
    and (storage.foldername(name))[2] = auth.uid()::text
  )
  with check (
    bucket_id = 'customer-avatars'
    and (storage.foldername(name))[1] = 'customers'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

create policy "Admins manage avatars"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'customer-avatars' and is_admin())
  with check (bucket_id = 'customer-avatars' and is_admin());
```

### deposit-receipts (private bucket - SENSITIVE)

```sql
-- Path: deposit-receipts/deposits/<deposit_id>/receipt.jpg

-- Customer can upload their own deposit's receipt
create policy "Customer uploads own deposit receipt"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'deposit-receipts'
    and (storage.foldername(name))[1] = 'deposits'
    and exists (
      select 1 from deposits d
      join appointments a on a.id = d.appointment_id
      where d.id = ((storage.foldername(name))[2])::uuid
        and a.customer_id = current_customer_id()
    )
  );

-- Customer can view their own receipts
create policy "Customer views own deposit receipts"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'deposit-receipts'
    and (storage.foldername(name))[1] = 'deposits'
    and exists (
      select 1 from deposits d
      join appointments a on a.id = d.appointment_id
      where d.id = ((storage.foldername(name))[2])::uuid
        and a.customer_id = current_customer_id()
    )
  );

-- Customer can delete/replace before shop confirms
create policy "Customer manages receipt before confirmation"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'deposit-receipts'
    and (storage.foldername(name))[1] = 'deposits'
    and exists (
      select 1 from deposits d
      join appointments a on a.id = d.appointment_id
      where d.id = ((storage.foldername(name))[2])::uuid
        and a.customer_id = current_customer_id()
        and d.status in ('pending', 'awaiting_review')
    )
  );

-- Shop members can view receipts for their shop's bookings
create policy "Shop members view shop deposit receipts"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'deposit-receipts'
    and (storage.foldername(name))[1] = 'deposits'
    and exists (
      select 1 from deposits d
      join appointments a on a.id = d.appointment_id
      where d.id = ((storage.foldername(name))[2])::uuid
        and is_shop_owner_or_manager(a.shop_id)
    )
  );

-- Admins can view all (for support and disputes)
create policy "Admins view all deposit receipts"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'deposit-receipts' and is_admin());

-- Admins can manage (rare, for legal/support purposes)
create policy "Admins manage deposit receipts"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'deposit-receipts' and is_admin_owner_or_partner())
  with check (bucket_id = 'deposit-receipts' and is_admin_owner_or_partner());
```

### verification-documents (private bucket - VERY SENSITIVE)

```sql
-- Path: verification-documents/shops/<shop_id>/<doc_type>.pdf

-- Shop owners can upload their own verification documents
create policy "Shop owners upload verification docs"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'verification-documents'
    and (storage.foldername(name))[1] = 'shops'
    and is_shop_owner(((storage.foldername(name))[2])::uuid)
  );

-- Shop owners can view their own documents
create policy "Shop owners view own verification docs"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'verification-documents'
    and (storage.foldername(name))[1] = 'shops'
    and is_shop_owner(((storage.foldername(name))[2])::uuid)
  );

-- Shop owners can delete (replace) before verification
create policy "Shop owners replace verification docs before verified"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'verification-documents'
    and (storage.foldername(name))[1] = 'shops'
    and is_shop_owner(((storage.foldername(name))[2])::uuid)
    and exists (
      select 1 from shops 
      where id = ((storage.foldername(name))[2])::uuid
        and verification_status in ('unverified', 'pending_verification')
    )
  );

-- Only owner-level admins can view verification documents (sensitive PII)
create policy "Owner admins view verification docs"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'verification-documents'
    and is_admin_owner_or_partner()
  );

create policy "Owner admins manage verification docs"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'verification-documents' and is_admin_owner_or_partner())
  with check (bucket_id = 'verification-documents' and is_admin_owner_or_partner());
```

---

## Frontend Upload Examples

### Upload shop cover photo (Next.js + Supabase JS)

```typescript
import { supabase } from '@/lib/supabase';

async function uploadShopCover(shopId: string, file: File) {
  const path = `shops/${shopId}/cover-${Date.now()}.${file.name.split('.').pop()}`;
  
  const { data, error } = await supabase.storage
    .from('shop-photos')
    .upload(path, file, {
      cacheControl: '3600',
      upsert: false,
    });
    
  if (error) throw error;
  
  // Get public URL
  const { data: urlData } = supabase.storage
    .from('shop-photos')
    .getPublicUrl(data.path);
    
  // Update shop record with new URL
  await supabase
    .from('shops')
    .update({ cover_photo_url: urlData.publicUrl })
    .eq('id', shopId);
    
  return urlData.publicUrl;
}
```

### Upload deposit receipt

```typescript
async function uploadDepositReceipt(depositId: string, file: File) {
  const ext = file.name.split('.').pop();
  const path = `deposits/${depositId}/receipt.${ext}`;
  
  const { data, error } = await supabase.storage
    .from('deposit-receipts')
    .upload(path, file, {
      cacheControl: '3600',
      upsert: true, // Allow replacement before confirmation
    });
    
  if (error) throw error;
  
  // Record in deposit_receipts table
  await supabase
    .from('deposit_receipts')
    .insert({
      deposit_id: depositId,
      storage_path: data.path,
      file_name: file.name,
      file_size_bytes: file.size,
      mime_type: file.type,
      uploaded_by: (await supabase.auth.getUser()).data.user?.id,
    });
    
  // Update deposit status to 'awaiting_review'
  await supabase
    .from('deposits')
    .update({ 
      status: 'awaiting_review',
      receipt_uploaded_at: new Date().toISOString(),
    })
    .eq('id', depositId);
}
```

### Get private file (deposit receipt) as signed URL

For private buckets, generate a signed URL with expiration:

```typescript
async function getReceiptUrl(receiptPath: string) {
  const { data, error } = await supabase.storage
    .from('deposit-receipts')
    .createSignedUrl(receiptPath, 60 * 60); // 1 hour expiry
    
  if (error) throw error;
  return data.signedUrl;
}
```

---

## File Size and Type Validation

In addition to bucket-level limits, validate on the client and server:

```typescript
// Client-side validation
function validateImage(file: File): string | null {
  const maxSize = 5 * 1024 * 1024; // 5 MB
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  
  if (file.size > maxSize) {
    return `File too large. Max ${maxSize / 1024 / 1024}MB.`;
  }
  if (!allowedTypes.includes(file.type)) {
    return `File type ${file.type} not allowed.`;
  }
  return null;
}

function validateReceipt(file: File): string | null {
  const maxSize = 5 * 1024 * 1024;
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  
  if (file.size > maxSize) return `File too large.`;
  if (!allowedTypes.includes(file.type)) return `Invalid file type.`;
  return null;
}
```

---

## Image Optimization

Supabase Storage doesn't auto-optimize images. Two approaches:

**Approach 1: Client-side resize before upload**

```typescript
async function resizeImage(file: File, maxWidth: number = 1920): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();
    
    reader.onload = (e) => {
      img.src = e.target?.result as string;
    };
    
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      let width = img.width;
      let height = img.height;
      
      if (width > maxWidth) {
        height = (maxWidth / width) * height;
        width = maxWidth;
      }
      
      canvas.width = width;
      canvas.height = height;
      ctx?.drawImage(img, 0, 0, width, height);
      
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to convert'));
      }, 'image/jpeg', 0.85);
    };
    
    reader.readAsDataURL(file);
  });
}
```

**Approach 2: Use Supabase image transformations (Pro plan)**

```typescript
const url = supabase.storage
  .from('shop-photos')
  .getPublicUrl('path/to/image.jpg', {
    transform: {
      width: 800,
      height: 600,
      resize: 'cover',
      quality: 80,
    },
  });
```

For Phase 1, use Approach 1 (client-side). Approach 2 requires Pro plan and is for later optimization.

---

## CDN and Caching

Supabase Storage serves files via Cloudflare CDN. Configure cache headers:

```typescript
await supabase.storage
  .from('shop-photos')
  .upload(path, file, {
    cacheControl: '3600', // 1 hour browser cache
  });
```

For images that rarely change (logos), use longer cache:
```typescript
cacheControl: '31536000' // 1 year
```

For frequently changing images, use shorter cache or cache busting (append timestamp to URL).

---

## Cleanup and Lifecycle

**Orphaned files** — files uploaded but not linked to any database record. Run a cleanup job weekly:

```sql
-- Pseudo-code for cleanup (run as service_role)
-- Delete shop-photos files where the shop has been hard-deleted
delete from storage.objects
where bucket_id = 'shop-photos'
  and (storage.foldername(name))[2]::uuid not in (select id from shops);
```

Build this as a scheduled Edge Function. See `Mawaedi_Background_Jobs.md`.

**Deleted shops** — soft-deleted shops keep their files. Hard-delete cleanup is a Phase 2 concern.

**Old deposit receipts** — once a deposit is `applied` or `refunded`, the receipt is no longer needed for active operations. Consider deleting receipts after 1 year for privacy compliance:

```sql
-- Delete receipt files for deposits older than 1 year and not in active state
-- Schedule as monthly job
```

---

## Storage Costs

Supabase Storage pricing (Pro plan):
- $0.021/GB stored per month
- $0.09/GB egress

Estimated monthly cost for 1000 active shops:
- 5 photos × 5MB avg per shop × 1000 shops = 25 GB
- Storage: 25 GB × $0.021 = $0.53/month
- Egress (assuming 50% of users view 10 photos/month): ~10 GB × $0.09 = $0.90/month

Storage costs are negligible at MVP scale. Will grow with shop count and customer activity.

---

## Backup of Storage

Storage isn't included in Supabase database backups. Set up separate storage backup:

```bash
# Sync to S3/B2 weekly via CLI
aws s3 sync supabase-storage/shop-photos s3://mawaedi-backups/storage/shop-photos/
aws s3 sync supabase-storage/deposit-receipts s3://mawaedi-backups/storage/deposit-receipts/
# etc.
```

For private buckets (deposit-receipts, verification-documents), use encrypted S3 buckets with separate access controls.

---

## Verification Checklist

After applying storage configuration:

- [ ] All 7 buckets created with correct visibility
- [ ] File size limits set correctly per bucket
- [ ] Allowed MIME types restricted
- [ ] RLS policies applied to `storage.objects`
- [ ] Test upload from unauthenticated user (should fail)
- [ ] Test upload from authenticated customer (succeeds for own avatar, fails for shop photo)
- [ ] Test upload from shop owner (succeeds for own shop, fails for other shops)
- [ ] Test admin access (succeeds for all)
- [ ] Verify public URLs work for public buckets
- [ ] Verify signed URLs work for private buckets
- [ ] Document storage paths conventions in team wiki
