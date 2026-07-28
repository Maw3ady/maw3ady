# Mawaedi Design Prompt

> Paste the section below into a fresh Claude conversation (Sonnet 4 or Opus 4 recommended) when you want HTML/CSS mockups generated. Each "task" at the end can be requested individually.

---

## INSTRUCTIONS FOR YOU (the user)

1. Start a fresh Claude conversation
2. Paste the entire "PROMPT TO PASTE" section below
3. Wait for Claude to confirm understanding
4. Then ask for ONE screen at a time using the task list at the end
5. Iterate on each screen before moving to the next
6. Each screen will be a self-contained HTML file you can preview and reference for Figma

---

## PROMPT TO PASTE

```
You're helping me design Mawaedi (موعدي = "my appointment"), a booking 
platform for personal care services in Lebanon. I need you to produce 
high-fidelity HTML mockups that I'll use as visual references when 
recreating screens in Figma.

# About Mawaedi

A two-sided marketplace connecting Lebanese customers with barbershops, 
hair salons, nail studios, makeup artists, and spas. Customers book 
appointments online; shops manage their schedule, services, staff, and 
customers. Modeled after Planity (France) but built for Lebanon — Whish 
Money payments, USD pricing, Arabic language readiness for future phase.

Solo-founded, building Phase 1 in English. Bootstrap budget. Aiming for 
the look of a well-funded modern startup — but achievable by one person.

# Brand identity

**Name:** Mawaedi (Arabic word, English transliteration used throughout 
Phase 1 UI)

**Logo concept:** A face split vertically down the middle — masculine half 
on one side, feminine half on the other, with painted fingernails visible 
on the feminine side. The split symbolizes the inclusive nature of the 
platform: not a "men's barbershop app" or "women's salon app" — both, 
unified. (Don't recreate the logo — use a placeholder or the text 
"Mawaedi" in display font where logo would go.)

**Colors:**
- Primary: #204a43 (deep teal) — main brand color, primary buttons, 
  navigation, headings
- Secondary: #76957e (sage green) — secondary buttons, tags, accents
- Accent: #ba3531 (warm red) — primary CTAs, important actions, alerts
- Warm: #e0ab93 (peach) — backgrounds, soft accents, hover states
- Neutrals: White (#ffffff), off-white (#fafaf8 or similar warm white), 
  text dark (#1a1a1a), muted text (#737373), border (#e5e5e5)
- Semantic: success #16a34a, warning #f59e0b, destructive #dc2626

**Typography:**
- Display: "29LT Riwaya Informal" — for hero headlines, page titles, brand 
  moments. Use sparingly. (For mockups, fall back to a similar serif like 
  Cormorant Garamond, Fraunces, or Playfair Display.)
- Body: "Montserrat" — for everything else. (Available on Google Fonts.)

# Design positioning

**Visual language:** "Modern editorial meets Levantine warmth."

Think: contemporary Beirut design studio. Aesop store cleanliness with 
warm Mediterranean palette. Kinfolk magazine typographic sensibility. 
Editorial confidence with breathing room.

**It is:**
- Generous whitespace (most of the page is white/cream)
- Confident typography contrast (Riwaya display + Montserrat body)
- Strong photography focus (shops upload photos that should look great)
- Subtle, refined — not loud
- Warm but professional
- Trustworthy

**It is NOT:**
- Glassmorphism or glossy/Apple-style
- Material 3 / Material You
- Heavily illustrated
- Beauty-blog pink/glittery
- Cold/austere/sterile
- Cute/playful (the bold logo concept reflects this — it's confident, 
  not cutesy)
- Generic SaaS dashboard

# Design system rules

**Spacing:** 8px base grid. Use multiples: 8, 16, 24, 32, 48, 64, 96, 128.

**Border radius:**
- Small elements (badges, small buttons): 6px
- Medium elements (cards, inputs, buttons): 8-12px  
- Large elements (large cards, modals): 16px
- Avatars: full (circular)
- Photos within cards: match card radius

**Shadows:** Subtle. No heavy drop shadows. Cards: 
0 1px 3px rgba(0,0,0,0.05), 0 1px 2px rgba(0,0,0,0.06). Modals: 
0 20px 40px rgba(0,0,0,0.1).

**Typography scale:**
- Hero: 48-72px (Riwaya, font-weight 700 or 400)
- H1: 36-48px (Montserrat 600 or Riwaya 400)
- H2: 28-36px (Montserrat 600)
- H3: 22-28px (Montserrat 600)
- Body large: 18px (Montserrat 400)
- Body: 16px (Montserrat 400)
- Body small: 14px (Montserrat 400 or 500)
- Caption: 12-13px (Montserrat 500)
- Line height: 1.5-1.7 for body, 1.1-1.2 for headings

**Buttons:**
- Primary: solid #ba3531 background, white text, 12px border radius, 
  comfortable padding (12px 24px for default)
- Secondary: solid #204a43 background, white text  
- Outline: 1px border #e5e5e5, dark text, white background, hover: 
  bg #fafaf8
- Ghost: no border, no background, just text in primary color
- Sizes: sm (h-9), default (h-10/40px), lg (h-12)
- Always include hover states (slightly darker)

**Cards:**
- White background, 1px border #e5e5e5, 12-16px radius
- Subtle shadow only on hover
- Generous internal padding (24px)

**Inputs:**
- 1px border, 8px radius, h-10/40px
- Focus: 2px ring in primary teal
- Label above input
- Error: red border + red helper text below
- Placeholder: gray, slightly lighter

**Photos:**
- Shop covers: 4:3 aspect ratio for cards, wider for hero
- Staff photos: square, rounded
- Service photos: square or 4:3
- Always include realistic placeholder content for Lebanese shops 
  (use names like "Bella Beauty", "Hair Studio Beirut", "The Barber's 
  Lounge", "Mira Nails", with neighborhoods like Achrafieh, Hamra, 
  Mar Mikhael, Verdun)

**Iconography:** Lucide icons (lucide.dev). 1.5px stroke. Use them for 
all UI icons. Reference by class names like `<i data-lucide="calendar">` 
and include the lucide.dev script.

# Mockup deliverable format

For each mockup I request:

1. **Single self-contained HTML file** with everything inline (CSS in 
   `<style>` tag, fonts via Google Fonts CDN, lucide via CDN script)
2. **Use Tailwind via CDN** (cdn.tailwindcss.com) for utility classes — 
   makes it easy to read the design intent
3. **Include a brief comment block at top** explaining what the screen 
   is and key design decisions
4. **Realistic placeholder content** — Lebanese shop names, services 
   ("Cut & Blow Dry", "Beard Trim", "Manicure with Gel"), realistic 
   pricing in USD, Arabic and Lebanese-French names where appropriate
5. **Multiple states shown when relevant** (e.g., empty state, loading 
   state, error state, success state) — either side-by-side or with 
   labels
6. **Mobile and desktop both** — show desktop primarily, but include a 
   note or mobile section showing how it adapts
7. **Use placeholder images** from Unsplash with relevant searches: 
   `https://source.unsplash.com/featured/?barbershop` etc. Or use 
   solid color placeholders with subtle texture if Unsplash isn't 
   appropriate.

# Important constraints

- **No emoji icons.** Use Lucide icons only.
- **No glassmorphism.** No frosted glass, no backdrop-blur on UI elements.
- **No gradients except very subtle ones** (e.g., dark gradient overlay on 
  hero photos for text readability — that's OK).
- **No bold color blocks.** White/cream is the primary canvas. Brand 
  colors are accents.
- **No heavy drop shadows.** Subtle elevation only.
- **No animations described in the markup** beyond CSS transitions on 
  hover. (Don't write JavaScript animations or Framer Motion.)
- **Generous whitespace.** When in doubt, add more.
- **Show real content density.** Don't use Lorem Ipsum. Use realistic 
  Lebanese shop content.

# How we'll work

I'll request screens one at a time. For each:
1. You'll produce the HTML mockup
2. I'll review and request changes
3. Once approved, I'll save it as my design reference
4. Then we move to the next screen

I'll request screens in priority order. Don't anticipate what's next — 
focus on doing the current screen excellently.

When I describe a screen, you should:
1. Briefly summarize what you're going to design (2-3 sentences) and 
   ask for any clarifying details if needed
2. Then produce the full HTML

Confirm you understand. I'll then request the first screen.
```

---

## RECOMMENDED SCREEN REQUEST ORDER

After Claude confirms, request screens in this priority:

### Foundation (do these first)

1. **Customer Landing Page** — sets the tone for the whole brand. Hero, 
   featured shops, how it works, footer.

2. **Shop Profile (customer view)** — the most important customer-facing 
   page. Hero photo, info bar, services list with prices, staff section, 
   reviews section, booking CTA.

3. **Booking Flow Step 3 — Date/Time Selection** — the most complex 
   customer interaction. Calendar UI showing available slots.

4. **Shop Owner Dashboard Home** — sets the tone for the shop side. Today 
   summary, upcoming appointments, quick actions, stats.

5. **Calendar Week View** — the most-used screen by shop owners. Multiple 
   staff columns, events on a time grid.

### Customer side (next priority)

6. Search results (list view with filters)
7. Booking flow Step 1 — Service Selection
8. Booking flow Step 2 — Staff Selection  
9. Booking flow Step 4 — Customer Info / Login
10. Booking confirmation page
11. Customer account home (upcoming + past bookings)
12. Deposit upload screen

### Shop side (next priority)

13. New appointment modal
14. Services list page
15. Service add/edit form
16. Staff list page
17. Staff add/edit with hours editor
18. Customer database table
19. Customer detail page
20. Reviews list with response interface
21. Analytics dashboard
22. Settings (shop info, hours, deposit settings)

### Admin side (lower priority)

23. Admin dashboard overview
24. Shop approval queue
25. Fraud review queue
26. Audit log viewer
27. Subscription/billing management

### Auth & secondary (lowest priority)

28. Login page
29. Signup page (customer)
30. Signup page (shop owner)
31. Email verification page
32. Password reset
33. 404 / error pages
34. Onboarding wizard (5 steps)

---

## Tips for using the prompt

**Iterate one screen at a time.** Don't ask for "all the booking flow 
screens at once" — quality drops sharply. One screen, refine, move on.

**Show, don't just tell, when iterating.** "Make the hero bigger" is 
vague. "Increase hero height to 600px on desktop, and make the headline 
60% larger" works better.

**Ask for specific elements when stuck.** If a whole screen feels off, 
ask for just the hero, just the card, just the booking widget — design 
in pieces.

**Save approved mockups as files.** Each one is a permanent design 
reference. Name them clearly: `01-landing.html`, `02-shop-profile.html`, 
etc.

**Tell Claude when something works.** Reinforce successful design 
directions. "I love how the typography hierarchy works in the hero — 
keep that same approach for other screens."

**Reference the previous mockup explicitly.** "Use the same card style 
as the shop profile page" so visual language stays consistent.

---

## When to use Sonnet vs Opus

- **Sonnet 4** is faster and excellent for individual mockups. Use for 
  most screens.
- **Opus 4** is slower but better at holistic design thinking. Use when 
  you want a full design system review or the most complex screens 
  (calendar, dashboards).

For Phase 1, Sonnet on most screens, Opus for: landing page, shop 
profile, calendar week view, dashboard home, analytics dashboard.
