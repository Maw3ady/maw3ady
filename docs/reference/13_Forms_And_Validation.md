# Mawaedi — Forms and Validation

> Standardized patterns for form handling, validation rules, and error states across the application.

---

## Stack

- **React Hook Form** for form state management (uncontrolled, performant)
- **Zod** for schema validation (shared between client and server)
- **shadcn/ui Form components** for consistent styling
- **Server Actions** for submission handling

---

## Validation Schemas

All schemas live in `lib/validation/`. Single source of truth for both client and server validation.

### Common Patterns

```typescript
// lib/validation/common.ts
import { z } from 'zod';

export const phoneSchema = z.string()
  .regex(/^\+\d{8,15}$/, 'Phone must be in E.164 format (e.g., +96170123456)');

export const emailSchema = z.string()
  .email('Invalid email address');

export const passwordSchema = z.string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/\d/, 'Password must contain a number');

export const usdAmountSchema = z.number()
  .nonnegative('Amount cannot be negative')
  .multipleOf(0.01, 'Amount can have at most 2 decimal places');

export const slugSchema = z.string()
  .min(3, 'Slug must be at least 3 characters')
  .max(50, 'Slug must be at most 50 characters')
  .regex(/^[a-z0-9-]+$/, 'Slug can only contain lowercase letters, numbers, and hyphens');
```

### Auth Schemas

```typescript
// lib/validation/auth.ts
import { z } from 'zod';
import { emailSchema, passwordSchema, phoneSchema } from './common';

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});

export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  full_name: z.string()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name must be at most 100 characters'),
  marketing_consent: z.boolean().default(false),
});

export const passwordResetSchema = z.object({
  email: emailSchema,
});

export const updatePasswordSchema = z.object({
  password: passwordSchema,
  confirm_password: z.string(),
}).refine(data => data.password === data.confirm_password, {
  message: 'Passwords do not match',
  path: ['confirm_password'],
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
```

### Shop Schemas

```typescript
// lib/validation/shop.ts
import { z } from 'zod';
import { phoneSchema, emailSchema } from './common';

const lebaneseGovernorateSchema = z.enum([
  'akkar', 'baalbek_hermel', 'beirut', 'bekaa', 'keserwen_jbeil',
  'mount_lebanon', 'north', 'south', 'nabatieh',
]);

const shopCategorySchema = z.enum([
  'barber', 'hair_salon', 'nails', 'makeup', 'spa',
]);

export const createShopSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(1000).optional(),
  
  address_line: z.string().max(200).optional(),
  neighborhood: z.string().min(2).max(100),
  city: z.string().min(2).max(100),
  region: lebaneseGovernorateSchema,
  latitude: z.number().min(33).max(35).optional(), // Lebanon bounds
  longitude: z.number().min(34).max(37).optional(),
  google_maps_url: z.string().url().optional(),
  
  phone: phoneSchema.optional(),
  email: emailSchema.optional(),
  website_url: z.string().url().optional(),
  instagram_handle: z.string().regex(/^[a-zA-Z0-9._]{1,30}$/, 'Invalid Instagram handle').optional(),
  tiktok_handle: z.string().regex(/^[a-zA-Z0-9._]{1,24}$/, 'Invalid TikTok handle').optional(),
  facebook_handle: z.string().regex(/^[a-zA-Z0-9.]{5,50}$/, 'Invalid Facebook handle').optional(),
  
  categories: z.array(shopCategorySchema).min(1, 'Select at least one category'),
});

export const updateShopSchema = createShopSchema.partial();

export const shopHoursSchema = z.object({
  hours: z.array(z.object({
    day_of_week: z.number().int().min(0).max(6),
    open_time: z.string().regex(/^\d{2}:\d{2}$/),
    close_time: z.string().regex(/^\d{2}:\d{2}$/),
    is_closed: z.boolean().default(false),
  })).length(7, 'Hours must be specified for all 7 days'),
});

export type CreateShopInput = z.infer<typeof createShopSchema>;
```

### Service Schemas

```typescript
// lib/validation/service.ts
import { z } from 'zod';
import { usdAmountSchema } from './common';

const shopCategorySchema = z.enum([
  'barber', 'hair_salon', 'nails', 'makeup', 'spa',
]);

export const createServiceSchema = z.object({
  category: shopCategorySchema,
  name: z.string().min(2).max(100),
  description: z.string().max(1000).optional(),
  duration_minutes: z.number().int().min(5).max(720),
  buffer_minutes: z.number().int().min(0).max(60).default(0),
  price_usd: usdAmountSchema,
  
  is_bookable_online: z.boolean().default(true),
  
  // Deposit configuration
  requires_deposit: z.boolean().default(false),
  deposit_amount_usd: usdAmountSchema.optional(),
  deposit_applies_to_total: z.boolean().default(true),
  deposit_refundable: z.boolean().default(true),
  deposit_refund_deadline_hours: z.number().int().min(0).max(720).default(24),
  custom_payment_deadline_hours: z.number().int().min(12).max(2160).optional(),
  
  // Relationships
  staff_ids: z.array(z.string().uuid()).optional(),
  addon_ids: z.array(z.string().uuid()).optional(),
  resource_requirements: z.array(z.object({
    resource_type: z.enum(['room', 'station', 'equipment']),
    quantity: z.number().int().min(1).max(10),
  })).optional(),
}).refine(
  data => !data.requires_deposit || (data.deposit_amount_usd && data.deposit_amount_usd > 0),
  {
    message: 'Deposit amount required when deposit is enabled',
    path: ['deposit_amount_usd'],
  }
);

export type CreateServiceInput = z.infer<typeof createServiceSchema>;
```

### Booking Schemas

```typescript
// lib/validation/booking.ts
import { z } from 'zod';

export const createBookingSchema = z.object({
  shop_id: z.string().uuid(),
  service_id: z.string().uuid(),
  staff_id: z.string().uuid().nullable(),
  starts_at: z.string().datetime(),
  addon_ids: z.array(z.string().uuid()).optional(),
  customer_notes: z.string().max(500).optional(),
});

export const cancelBookingSchema = z.object({
  reason: z.string().max(500).optional(),
});

export const rescheduleBookingSchema = z.object({
  new_starts_at: z.string().datetime(),
});
```

### Customer Schemas

```typescript
// lib/validation/customer.ts
import { z } from 'zod';
import { phoneSchema, emailSchema } from './common';

export const createWalkInCustomerSchema = z.object({
  full_name: z.string().min(2).max(100),
  phone: phoneSchema,
  email: emailSchema.optional(),
  notes: z.string().max(1000).optional(),
});

export const updateCustomerProfileSchema = z.object({
  full_name: z.string().min(2).max(100),
  phone: phoneSchema.optional(),
  date_of_birth: z.string().date().optional(),
  gender: z.enum(['male', 'female', 'other', 'prefer_not_to_say']).optional(),
  preferred_language: z.enum(['en', 'ar', 'fr']).default('en'),
  marketing_consent: z.boolean(),
});

export const blockCustomerSchema = z.object({
  reason: z.string().min(5).max(500),
});
```

---

## Form Implementation Patterns

### Pattern 1: Server Action with Form

The cleanest pattern for forms — uses progressive enhancement, works without JavaScript.

```typescript
// app/dashboard/services/new/actions.ts
'use server';

import { createServerClient } from '@/lib/supabase/server';
import { createServiceSchema } from '@/lib/validation/service';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export async function createService(prevState: any, formData: FormData) {
  // Parse and validate
  const rawData = {
    name: formData.get('name'),
    category: formData.get('category'),
    duration_minutes: Number(formData.get('duration_minutes')),
    price_usd: Number(formData.get('price_usd')),
    requires_deposit: formData.get('requires_deposit') === 'true',
    // ...
  };
  
  const result = createServiceSchema.safeParse(rawData);
  
  if (!result.success) {
    return {
      success: false,
      errors: result.error.flatten().fieldErrors,
    };
  }
  
  // Authenticate
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, errors: { _form: ['Unauthorized'] } };
  
  // Get shop
  const { data: membership } = await supabase
    .from('shop_members')
    .select('shop_id')
    .eq('user_id', user.id)
    .single();
  
  if (!membership) return { success: false, errors: { _form: ['No shop found'] } };
  
  // Insert
  const { error } = await supabase
    .from('services')
    .insert({ shop_id: membership.shop_id, ...result.data });
  
  if (error) {
    return { success: false, errors: { _form: [error.message] } };
  }
  
  revalidatePath('/dashboard/services');
  redirect('/dashboard/services');
}
```

```typescript
// app/dashboard/services/new/page.tsx
'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { createService } from './actions';
import { Input, Button } from '@/components/ui';

export default function NewServicePage() {
  const [state, formAction] = useFormState(createService, {
    success: false,
    errors: {},
  });
  
  return (
    <form action={formAction} className="space-y-4 max-w-md">
      <Input
        label="Service name"
        name="name"
        required
        error={state.errors?.name?.[0]}
      />
      
      <Input
        label="Duration (minutes)"
        name="duration_minutes"
        type="number"
        required
        error={state.errors?.duration_minutes?.[0]}
      />
      
      <Input
        label="Price (USD)"
        name="price_usd"
        type="number"
        step="0.01"
        required
        error={state.errors?.price_usd?.[0]}
      />
      
      {state.errors?._form && (
        <div className="rounded-md bg-destructive-light p-3 text-sm text-destructive">
          {state.errors._form[0]}
        </div>
      )}
      
      <SubmitButton />
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" loading={pending}>
      Create Service
    </Button>
  );
}
```

### Pattern 2: React Hook Form (for complex forms)

For multi-step forms or forms with complex state, use React Hook Form:

```typescript
// app/dashboard/services/new/page.tsx
'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { toast } from 'sonner';
import { createServiceSchema, CreateServiceInput } from '@/lib/validation/service';
import { Input, Button } from '@/components/ui';

export default function NewServicePage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const { register, handleSubmit, watch, formState: { errors } } = useForm<CreateServiceInput>({
    resolver: zodResolver(createServiceSchema),
    defaultValues: {
      buffer_minutes: 0,
      is_bookable_online: true,
      requires_deposit: false,
    },
  });
  
  const requiresDeposit = watch('requires_deposit');
  
  const onSubmit = async (data: CreateServiceInput) => {
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/dashboard/services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error?.message || 'Failed to create service');
      }
      
      toast.success('Service created');
      router.push('/dashboard/services');
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };
  
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-w-md">
      <Input
        label="Service name"
        {...register('name')}
        error={errors.name?.message}
      />
      
      <select {...register('category')} className="w-full ...">
        <option value="hair_salon">Hair Salon</option>
        <option value="barber">Barber</option>
        {/* ... */}
      </select>
      
      <Input
        label="Duration (minutes)"
        type="number"
        {...register('duration_minutes', { valueAsNumber: true })}
        error={errors.duration_minutes?.message}
      />
      
      <Input
        label="Price (USD)"
        type="number"
        step="0.01"
        {...register('price_usd', { valueAsNumber: true })}
        error={errors.price_usd?.message}
      />
      
      <label className="flex items-center gap-2">
        <input type="checkbox" {...register('requires_deposit')} />
        <span>Require deposit</span>
      </label>
      
      {requiresDeposit && (
        <Input
          label="Deposit amount (USD)"
          type="number"
          step="0.01"
          {...register('deposit_amount_usd', { valueAsNumber: true })}
          error={errors.deposit_amount_usd?.message}
        />
      )}
      
      <Button type="submit" loading={isSubmitting}>Create Service</Button>
    </form>
  );
}
```

### Pattern 3: Multi-Step Form (Wizard)

For complex flows like shop onboarding:

```typescript
// app/(dashboard)/onboarding/wizard.tsx
'use client';

import { useState } from 'react';
import { useForm, FormProvider } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

const onboardingSchema = z.object({
  // All fields combined
  name: z.string().min(2),
  categories: z.array(z.string()).min(1),
  // ... etc
});

type OnboardingData = z.infer<typeof onboardingSchema>;

export function OnboardingWizard() {
  const [step, setStep] = useState(1);
  const totalSteps = 5;
  
  const form = useForm<OnboardingData>({
    resolver: zodResolver(onboardingSchema),
    mode: 'onBlur',
  });
  
  const next = async () => {
    // Validate current step's fields
    const fieldsToValidate = getFieldsForStep(step);
    const isValid = await form.trigger(fieldsToValidate);
    if (isValid) setStep(step + 1);
  };
  
  const previous = () => setStep(Math.max(1, step - 1));
  
  const onSubmit = async (data: OnboardingData) => {
    // Submit complete data
  };
  
  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <ProgressIndicator current={step} total={totalSteps} />
        
        {step === 1 && <ShopBasicsStep />}
        {step === 2 && <CategoriesStep />}
        {step === 3 && <AddressStep />}
        {step === 4 && <ContactStep />}
        {step === 5 && <ReviewStep />}
        
        <div className="flex justify-between mt-6">
          {step > 1 && <Button type="button" variant="outline" onClick={previous}>Back</Button>}
          {step < totalSteps ? (
            <Button type="button" onClick={next}>Continue</Button>
          ) : (
            <Button type="submit" loading={form.formState.isSubmitting}>Complete</Button>
          )}
        </div>
      </form>
    </FormProvider>
  );
}

function ShopBasicsStep() {
  const { register, formState: { errors } } = useFormContext<OnboardingData>();
  return (
    <div className="space-y-4">
      <Input label="Shop name" {...register('name')} error={errors.name?.message} />
      <Textarea label="Description" {...register('description')} />
    </div>
  );
}
```

---

## Common Form UI Patterns

### Currency Input

```typescript
// components/forms/currency-input.tsx
import { Input } from '@/components/ui/input';

export function CurrencyInput({ ...props }: any) {
  return (
    <div className="relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
      <Input className="pl-7" type="number" step="0.01" min="0" {...props} />
    </div>
  );
}
```

### Phone Input

```typescript
// components/forms/phone-input.tsx
import { Input } from '@/components/ui/input';

export function PhoneInput({ value, onChange, ...props }: any) {
  // Auto-format as user types
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let v = e.target.value.replace(/[^\d+]/g, '');
    
    // Auto-prepend +961 for Lebanese numbers
    if (v && !v.startsWith('+')) {
      if (v.startsWith('0')) v = v.slice(1);
      v = '+961' + v;
    }
    
    onChange(v);
  };
  
  return (
    <Input
      type="tel"
      placeholder="+961 70 123 456"
      value={value}
      onChange={handleChange}
      {...props}
    />
  );
}
```

### Date/Time Picker

For dates: use shadcn's `Calendar` + `Popover`. For time: native `<input type="time">` is fine.

```typescript
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';

export function DatePicker({ value, onChange }: { value: Date | undefined; onChange: (date: Date) => void }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="justify-start">
          {value ? format(value, 'PPP') : 'Pick a date'}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0">
        <Calendar mode="single" selected={value} onSelect={onChange} />
      </PopoverContent>
    </Popover>
  );
}
```

### File Upload

```typescript
// components/forms/file-upload.tsx
'use client';

import { useState } from 'react';
import { Upload } from 'lucide-react';

interface FileUploadProps {
  accept?: string;
  maxSizeMB?: number;
  onUpload: (file: File) => Promise<string>;
  preview?: string;
}

export function FileUpload({ accept = 'image/*', maxSizeMB = 5, onUpload, preview }: FileUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState(preview);
  
  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    if (file.size > maxSizeMB * 1024 * 1024) {
      setError(`File too large. Max ${maxSizeMB}MB.`);
      return;
    }
    
    setError(null);
    setUploading(true);
    
    try {
      const url = await onUpload(file);
      setPreviewUrl(url);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
    }
  };
  
  return (
    <div>
      <label className="cursor-pointer block">
        {previewUrl ? (
          <img src={previewUrl} alt="" className="w-32 h-32 rounded-md object-cover" />
        ) : (
          <div className="w-32 h-32 rounded-md border-2 border-dashed border-border flex items-center justify-center hover:border-primary">
            <Upload className="h-6 w-6 text-muted-foreground" />
          </div>
        )}
        <input
          type="file"
          accept={accept}
          onChange={handleChange}
          disabled={uploading}
          className="sr-only"
        />
      </label>
      {error && <p className="text-sm text-destructive mt-2">{error}</p>}
      {uploading && <p className="text-sm text-muted-foreground mt-2">Uploading...</p>}
    </div>
  );
}
```

---

## Server-Side Validation

**Always validate on the server.** Client validation is for UX; server validation is for security.

```typescript
// app/api/dashboard/services/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { createServiceSchema } from '@/lib/validation/service';

export async function POST(request: NextRequest) {
  const body = await request.json();
  
  // Validate input
  const result = createServiceSchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json({
      error: {
        code: 'validation_error',
        message: 'Invalid input',
        details: result.error.flatten().fieldErrors,
      },
    }, { status: 400 });
  }
  
  // Authenticate
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({
      error: { code: 'unauthorized', message: 'Not authenticated' },
    }, { status: 401 });
  }
  
  // Authorize and execute
  // ...
}
```

---

## Error Handling

### Display strategies

- **Field errors:** show inline below input
- **Form-level errors:** show in alert at top of form
- **API errors:** toast notifications + form-level alert
- **Network errors:** toast with retry action

### Error Display Component

```typescript
// components/forms/form-error.tsx
import { AlertCircle } from 'lucide-react';

export function FormError({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-md bg-destructive-light border border-destructive p-3 flex gap-2">
      <AlertCircle className="h-5 w-5 text-destructive shrink-0" />
      <p className="text-sm text-destructive">{message}</p>
    </div>
  );
}
```

---

## Optimistic Updates

For better UX, update UI immediately and rollback on error:

```typescript
import { useMutation, useQueryClient } from '@tanstack/react-query';

function useUpdateAppointmentStatus() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const response = await fetch(`/api/dashboard/appointments/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      if (!response.ok) throw new Error('Update failed');
      return response.json();
    },
    onMutate: async ({ id, status }) => {
      // Cancel in-flight queries
      await queryClient.cancelQueries({ queryKey: ['appointments'] });
      
      // Snapshot previous value
      const previous = queryClient.getQueryData(['appointments']);
      
      // Optimistically update
      queryClient.setQueryData(['appointments'], (old: any) => 
        old?.map((a: any) => a.id === id ? { ...a, status } : a)
      );
      
      return { previous };
    },
    onError: (err, variables, context) => {
      // Rollback on error
      queryClient.setQueryData(['appointments'], context?.previous);
      toast.error('Failed to update appointment');
    },
    onSettled: () => {
      // Refetch after either success or error
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
  });
}
```

---

## Form Accessibility

- Always use `<label>` (or `aria-label`)
- Connect errors to fields with `aria-describedby`
- Use `aria-invalid` for invalid fields
- Use `aria-required` for required fields
- Group related fields with `<fieldset>` and `<legend>`
- Provide clear focus indicators
- Don't disable submit button on validation errors (let user submit and see errors)

---

## Common Validation Rules Reference

| Field | Rules |
|---|---|
| Email | Valid email format |
| Password | Min 8 chars, mixed case, number |
| Phone | E.164 format starting with `+` |
| URL | Valid URL with protocol |
| Date | ISO 8601 format |
| Currency | Non-negative, max 2 decimal places |
| Slug | Lowercase, alphanumeric, hyphens only |
| Name | 2-100 chars, no special chars |
| Notes/Description | Max 1000 chars |
| Image upload | Max 5MB, JPG/PNG/WebP |
| Receipt upload | Max 5MB, JPG/PNG/WebP/PDF |
