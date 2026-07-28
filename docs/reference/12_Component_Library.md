# Mawaedi — Component Library

> Design system tokens and reusable React components built on shadcn/ui.

---

## Philosophy

The component library is **owned in-tree** (not a separate package). All components live in `components/` in the main repo. Built on shadcn/ui primitives (which copies code into your project), Tailwind for styling, Radix UI under the hood for accessibility.

---

## Design System Tokens

### Colors (tailwind.config.ts)

```typescript
import type { Config } from 'tailwindcss';

const config: Config = {
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#204a43',
          50: '#f0f4f3', 100: '#d6e0dd', 200: '#adc1bb', 300: '#84a299',
          400: '#5a8378', 500: '#3a6359', 600: '#2d5048',
          700: '#204a43', 800: '#1a3c37', 900: '#13302c',
          foreground: '#ffffff',
        },
        secondary: {
          DEFAULT: '#76957e',
          50: '#f4f7f5', 100: '#dee7e1', 200: '#bdcfc4', 300: '#9bb7a7',
          400: '#76957e', 500: '#5d7964', 600: '#4a6151', 700: '#3d5042',
          foreground: '#ffffff',
        },
        accent: {
          DEFAULT: '#ba3531',
          50: '#fdf2f1', 100: '#fbe1df', 200: '#f5b5b1', 300: '#ee8983',
          400: '#d05a55', 500: '#ba3531', 600: '#9c2925', 700: '#7d201d',
          foreground: '#ffffff',
        },
        warm: {
          DEFAULT: '#e0ab93',
          50: '#fdf8f5', 100: '#fbeee5', 200: '#f4d4c2', 300: '#ecbaa0',
          400: '#e0ab93', 500: '#ce8c6e', 600: '#a86e54', 700: '#7d5240',
          foreground: '#1a1a1a',
        },
        success: { DEFAULT: '#16a34a', light: '#dcfce7', foreground: '#fff' },
        warning: { DEFAULT: '#f59e0b', light: '#fef3c7', foreground: '#1a1a1a' },
        destructive: { DEFAULT: '#dc2626', light: '#fee2e2', foreground: '#fff' },
        info: { DEFAULT: '#0ea5e9', light: '#e0f2fe', foreground: '#fff' },
        background: '#ffffff',
        foreground: '#1a1a1a',
        muted: { DEFAULT: '#f5f5f5', foreground: '#737373' },
        border: '#e5e5e5',
        input: '#e5e5e5',
        ring: '#204a43',
      },
      fontFamily: {
        sans: ['var(--font-montserrat)', 'system-ui', 'sans-serif'],
        display: ['var(--font-riwaya)', 'serif'],
      },
      borderRadius: {
        sm: '0.25rem',
        DEFAULT: '0.375rem',
        md: '0.5rem',
        lg: '0.75rem',
        xl: '1rem',
      },
    },
  },
};

export default config;
```

### Typography Setup

```typescript
// app/layout.tsx
import { Montserrat } from 'next/font/google';
import localFont from 'next/font/local';

const montserrat = Montserrat({ 
  subsets: ['latin'], variable: '--font-montserrat', display: 'swap',
});

const riwaya = localFont({
  src: [
    { path: '../public/fonts/riwaya-regular.woff2', weight: '400' },
    { path: '../public/fonts/riwaya-bold.woff2', weight: '700' },
  ],
  variable: '--font-riwaya',
  display: 'swap',
});
```

Usage:
```jsx
<h1 className="font-display text-5xl">Welcome to Mawaedi</h1>
<h2 className="text-3xl font-semibold">Services</h2>
<p className="text-base leading-relaxed">...</p>
```

---

## shadcn/ui Setup

```bash
npx shadcn@latest init
# When prompted: TypeScript yes, base color slate, CSS variables yes

# Add components as needed
npx shadcn@latest add button input dialog dropdown-menu select form toast card badge avatar
```

This creates `components/ui/` directory with all primitives.

---

## Core Components

### Button

```typescript
// components/ui/button.tsx
import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from '@radix-ui/react-slot';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-foreground hover:bg-primary-800',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary-600',
        accent: 'bg-accent text-accent-foreground hover:bg-accent-600',
        outline: 'border border-border bg-background hover:bg-muted',
        ghost: 'hover:bg-muted',
        link: 'text-primary underline-offset-4 hover:underline',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
      },
      size: {
        sm: 'h-9 px-3',
        default: 'h-10 px-4 py-2',
        lg: 'h-12 px-6 text-base',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: { variant: 'primary', size: 'default' },
  }
);

interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export function Button({
  className, variant, size, asChild = false, loading = false, children, ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading && <Spinner className="h-4 w-4 animate-spin" />}
      {children}
    </Comp>
  );
}
```

### Input with Label and Error

```typescript
// components/ui/input.tsx
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
  label?: string;
  helperText?: string;
}

export function Input({ className, error, label, helperText, id, ...props }: InputProps) {
  const inputId = id || `input-${Math.random()}`;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium">
          {label}
          {props.required && <span className="text-destructive ms-1">*</span>}
        </label>
      )}
      <input
        id={inputId}
        className={cn(
          'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm',
          'placeholder:text-muted-foreground',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          'disabled:cursor-not-allowed disabled:opacity-50',
          error && 'border-destructive focus-visible:ring-destructive',
          className
        )}
        aria-invalid={!!error}
        {...props}
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
      {helperText && !error && <p className="text-sm text-muted-foreground">{helperText}</p>}
    </div>
  );
}
```

### Card

```typescript
// components/ui/card.tsx
export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('rounded-lg border border-border bg-card shadow-sm', className)}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex flex-col space-y-1.5 p-6', className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn('text-2xl font-semibold', className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-6 pt-0', className)} {...props} />;
}
```

### Badge

```typescript
// components/ui/badge.tsx
const badgeVariants = cva(
  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground',
        secondary: 'bg-secondary text-secondary-foreground',
        success: 'bg-success-light text-success',
        warning: 'bg-warning-light text-warning',
        destructive: 'bg-destructive-light text-destructive',
        outline: 'border border-border text-foreground',
      },
    },
    defaultVariants: { variant: 'default' },
  }
);

export function Badge({ className, variant, ...props }: 
  React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof badgeVariants>) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}
```

### Toast Notifications

Use Sonner via shadcn:

```typescript
// app/layout.tsx
import { Toaster } from 'sonner';
<Toaster position="top-right" richColors />
```

Usage:
```typescript
import { toast } from 'sonner';
toast.success('Booking confirmed');
toast.error('Failed to save');
toast('New booking', { action: { label: 'View', onClick: () => router.push('/dashboard') } });
```

### Dialog (Modal)

Use shadcn's Dialog component (built on Radix UI). Standard pattern:

```jsx
<Dialog>
  <DialogTrigger asChild><Button>Open</Button></DialogTrigger>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>New Appointment</DialogTitle>
      <DialogDescription>Create an appointment</DialogDescription>
    </DialogHeader>
    {/* Form content */}
    <DialogFooter>
      <Button type="submit">Save</Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
```

### Skeleton (Loading)

```typescript
// components/ui/skeleton.tsx
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('animate-pulse rounded-md bg-muted', className)} {...props} />;
}
```

---

## Form Components (React Hook Form + Zod)

### Form Wrapper

```typescript
'use client';
import { useForm, FormProvider } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

export function Form<T extends z.ZodSchema>({ 
  schema, defaultValues, onSubmit, children 
}: {
  schema: T;
  defaultValues?: z.infer<T>;
  onSubmit: (data: z.infer<T>) => void | Promise<void>;
  children: (form: ReturnType<typeof useForm>) => React.ReactNode;
}) {
  const form = useForm({ resolver: zodResolver(schema), defaultValues });
  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>{children(form)}</form>
    </FormProvider>
  );
}
```

Usage:
```jsx
const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

<Form schema={schema} onSubmit={handleLogin}>
  {({ register, formState: { errors } }) => (
    <>
      <Input label="Email" {...register('email')} error={errors.email?.message} />
      <Input label="Password" type="password" {...register('password')} error={errors.password?.message} />
      <Button type="submit">Sign In</Button>
    </>
  )}
</Form>
```

---

## Domain-Specific Components

### Shop Card

```typescript
// components/shop/shop-card.tsx
import Link from 'next/link';
import Image from 'next/image';
import { Star, MapPin } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';

export function ShopCard({ shop }: ShopCardProps) {
  return (
    <Link href={`/${shop.city.toLowerCase()}/${shop.slug}`}>
      <Card className="overflow-hidden hover:shadow-md transition-shadow">
        <div className="relative aspect-[4/3] bg-muted">
          {shop.cover_photo_url && (
            <Image src={shop.cover_photo_url} alt={shop.name} fill className="object-cover" />
          )}
          <div className="absolute top-2 left-2 flex gap-1 flex-wrap">
            {shop.categories.slice(0, 2).map(c => (
              <Badge key={c.category} variant="secondary" className="capitalize">
                {c.category.replace('_', ' ')}
              </Badge>
            ))}
          </div>
        </div>
        <div className="p-4 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold leading-tight">{shop.name}</h3>
            {shop.rating_avg && (
              <div className="flex items-center gap-1 text-sm shrink-0">
                <Star className="h-4 w-4 fill-warning text-warning" />
                <span>{shop.rating_avg.toFixed(1)}</span>
                <span className="text-muted-foreground">({shop.rating_count})</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <MapPin className="h-3.5 w-3.5" />
            <span>{shop.neighborhood}, {shop.city}</span>
          </div>
          <p className="text-sm">${shop.price_range_min} - ${shop.price_range_max}</p>
        </div>
      </Card>
    </Link>
  );
}
```

### Service Card

```typescript
// components/shop/service-card.tsx
export function ServiceCard({ service, onSelect, selected }: ServiceCardProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        'w-full text-left rounded-lg border p-4 transition-all',
        selected ? 'border-primary bg-primary/5 ring-2 ring-primary' : 'border-border hover:border-primary/50'
      )}
    >
      <div className="flex gap-4">
        {service.photo_url && (
          <div className="relative w-20 h-20 shrink-0 rounded-md overflow-hidden bg-muted">
            <Image src={service.photo_url} alt={service.name} fill className="object-cover" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h4 className="font-medium">{service.name}</h4>
            <span className="font-semibold whitespace-nowrap">${service.price_usd.toFixed(2)}</span>
          </div>
          {service.description && (
            <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{service.description}</p>
          )}
          <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
            <span>{service.duration_minutes} min</span>
            {service.requires_deposit && (
              <Badge variant="outline" className="text-xs">Deposit required</Badge>
            )}
          </div>
        </div>
      </div>
    </button>
  );
}
```

### Calendar Event

```typescript
// components/calendar/calendar-event.tsx
const statusStyles = {
  pending_deposit: 'bg-warm-100 border-warm text-warm-700',
  confirmed: 'bg-primary-100 border-primary text-primary-700',
  completed: 'bg-secondary-100 border-secondary text-secondary-700',
  cancelled: 'bg-muted text-muted-foreground line-through',
  no_show: 'bg-destructive/10 border-destructive text-destructive',
};

export function CalendarEvent({ appointment, onClick }: CalendarEventProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full text-left rounded-md border-l-4 p-2 text-xs hover:opacity-80 transition-opacity',
        statusStyles[appointment.status]
      )}
    >
      <div className="font-medium truncate">{appointment.customer_name_snapshot}</div>
      <div className="truncate">{appointment.service_name}</div>
      <div className="text-[10px] mt-0.5">
        {format(new Date(appointment.starts_at), 'h:mm a')}
      </div>
    </button>
  );
}
```

### Empty State

```typescript
// components/shared/empty-state.tsx
export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="text-center py-16 px-4">
      {Icon && (
        <div className="inline-flex p-4 rounded-full bg-muted mb-4">
          <Icon className="h-8 w-8 text-muted-foreground" />
        </div>
      )}
      <h3 className="text-lg font-semibold mb-2">{title}</h3>
      {description && (
        <p className="text-muted-foreground mb-6 max-w-sm mx-auto">{description}</p>
      )}
      {action && (
        action.href 
          ? <Button asChild><Link href={action.href}>{action.label}</Link></Button>
          : <Button onClick={action.onClick}>{action.label}</Button>
      )}
    </div>
  );
}
```

### Stat Card (Dashboard)

```typescript
// components/dashboard/stat-card.tsx
interface StatCardProps {
  label: string;
  value: string | number;
  trend?: { value: number; direction: 'up' | 'down' };
  icon?: LucideIcon;
}

export function StatCard({ label, value, trend, icon: Icon }: StatCardProps) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-3xl font-bold mt-2">{value}</p>
            {trend && (
              <p className={cn(
                'text-xs mt-2',
                trend.direction === 'up' ? 'text-success' : 'text-destructive'
              )}>
                {trend.direction === 'up' ? '↑' : '↓'} {Math.abs(trend.value)}% vs last week
              </p>
            )}
          </div>
          {Icon && (
            <div className="p-3 rounded-lg bg-primary/10">
              <Icon className="h-5 w-5 text-primary" />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
```

---

## Component Naming Conventions

- `PascalCase` for component files and exports
- Props interfaces: `<ComponentName>Props`
- Variant components use `cva` from `class-variance-authority`
- Generic components in `components/ui/`
- Domain components in `components/<domain>/` (booking, shop, calendar, dashboard, etc.)

---

## When to Create Components

**Create:** Repeated 3+ times, encapsulates non-trivial logic, has distinct styling.

**Don't create:** Used once or twice, just adds a wrapper around existing primitives.

---

## Composition Pattern

Prefer composition:
```jsx
<Card>
  <CardHeader>
    <CardTitle>Title</CardTitle>
  </CardHeader>
  <CardContent>...</CardContent>
</Card>
```

Over props-based APIs:
```jsx
<Card title="Title" content={<>...</>} />
```

---

## Animation Guidelines

Use Framer Motion sparingly:
- Page transitions: avoid (slow on mobile)
- Modal entry/exit: subtle ease-out
- List reordering: helps UX
- Hover effects: prefer CSS transitions

Always respect `prefers-reduced-motion`:
```typescript
import { useReducedMotion } from 'framer-motion';
const reducedMotion = useReducedMotion();
const variants = reducedMotion ? noAnimation : normalAnimation;
```

---

## Component Testing

Each significant component gets a test file:

```typescript
// components/shop/shop-card.test.tsx
import { render, screen } from '@testing-library/react';
import { ShopCard } from './shop-card';

describe('ShopCard', () => {
  it('renders shop name and rating', () => {
    render(<ShopCard shop={mockShop} />);
    expect(screen.getByText(mockShop.name)).toBeInTheDocument();
    expect(screen.getByText('4.7')).toBeInTheDocument();
  });
});
```

---

## Storybook

Skip for Phase 1. Component preview happens in the actual app. Reconsider for Phase 2 when component count grows.
