# 09 — Book your stay (guest booking journey)

Captured **2026-11-28** on homeyhuts.com from the live pages (signed out,
then signed in as a guest for checkout and trips), their APIs and the
JavaScript bundles. Read-only: no booking, lead, promo code or payment was
submitted; **Confirm & Pay** and the WhatsApp enquiry were not pressed.

"Book your stay" is the guest side of Homeyhuts: a marketplace of every
listed property. It is reached from the floating **Book your stay** button,
the account menu, and `/stays`.

## Journey at a glance

```
/stays  ──search / chip──▶  /search/<place>/homes  ──card──▶  /rooms/<serialId>?checkIn&checkOut&adults…
                                                                  │
                         ┌────────────────────────────────────────┴───────────────────────────┐
                 host plan = SUBSCRIPTION                                          host plan = HH_FULL_SERVICE / HH_MANAGED
              "Book with host directly"                                     "Complete Booking" (instant) or "Reserve"
                         │                                                                      │
              sign in (email/WhatsApp + captcha)                                   sign in (email/WhatsApp + captcha)
                         │                                                                      │
        POST booking-lead → WhatsApp chat to host                       /book/stays/<serialId>?… (checkout)
        with a prefilled enquiry message                                 promo code → create booking / request
                                                                                    │
                                                                     Razorpay → /razorpay-payment → /trips
```

## 1. `/stays` — landing

| Part | What it does |
|---|---|
| Header | Logo, account button + menu |
| Title | "Book Your Happy Vacation Stay" |
| Search bar | **Search Destination or Property** (autocomplete: places and property names), **Start Date**, **End Date**, **Guests** (default 1), search button |
| Category chips | Horizontal scroll: Featured (count badge), Premium, then popular cities with photos (Dehradun, Hyderabad, Mussoorie, Delhi NCR, …); arrow to scroll |
| Quick filters | **Direct Host Booking**, **Hot Price** toggles |
| Listing grid | 4 cards per row, infinite scroll (24 per page) |
| SEO block | "Popular Homestay & Vacation Rental Destinations": 18 cities, each with 18 type links (Villa, Farm House, Cottage, Glamping, …) |

**Listing card:** photo carousel (arrows on hover), **Hot Price** badge, like
(heart + count), share (+ count), plan badge icon, title (1 line), city,
state, "N Guests · N Bedroom", strike-through + current **price / night**, and
strike-through + **total (dates)** for the default dates (tonight → tomorrow).
A card opens the property in a new tab.

**APIs**

- `GET property/api/v1/property-search/home-page-list-v2?type=infinite&page&pageSize=24&propertyUnique=featured`
  → `{data[], total, page, pageSize, totalPage}`. Each item:
  `propertySerialId, title, description, priceDetails{fromDate, toDate, breakdown[], pricePerNight, strikeThroughPrice, perNightPriceIncAll, perNightStrikeThroughPriceIncAll, totalPrice, totalStrikeThroughPrice}, hotPrice, userLiked, likeCount, shareCount, viewCount, bed, bedRoom, bathRoom, guestAllowed, planType, IsChannelManager, propertyFiles[], propertyAddress{latitude, longitude, city, state, country}, managedServiceType, ratingSummary`.
- `GET property/api/v1/property/property-combined-filter-web` (chips),
  `GET property/api/v1/property/unified-search?query&limit=3` (autocomplete).

## 2. `/search/<place>/homes` — results

URL carries the whole search:
`?page&address&swLat&swLng&neLat&neLng&placeType&centerLat&centerLng&searchType=autocomplete&adults&children&infants&pets&guest`.

| Part | What it does |
|---|---|
| Search bar | Same four fields, now in the header |
| Filter pills | **Price**, **Rooms & Beds**, **Property Type**, **Unique Features**, **Discounts**, **Direct Host Booking**, **Hot Price**, **More Filters** |
| Result header | "Vacation rentals in Goa (98 Properties)", **Sort By: Top Picks** |
| Left | 3-column card grid (same card as `/stays`), paged |
| Right | Map (zoom ±, scale) with **price pins** per property; panning sends new `sw/ne` bounds |

**APIs**

- `GET property/api/v1/property-search/v3?…same query…&page&pageSize=24`.
- `GET property/api/v1/property/search-filter` →
  `{propertyType[{_id,name}], uniqueFeatures[], specialGateways[] (e.g. Destination Wedding), discount[] (e.g. Last Minute Deals), moreFilters[{filterName, key, groups[{group, filters[], fold}]}]}` (e.g. "Type of Place").

## 3. `/rooms/<serialId>` — property page

Query: `checkIn, checkOut, adults, children, infants, pets`.

| Section | Content |
|---|---|
| Breadcrumb | Home › State › Stays in City › Type in City › title |
| Title row | Plan badge, title, "City, State, Country", price / night |
| Gallery | 1 large + 4 small photos, **View photos** (full gallery) |
| Host line | "Entire House hosted by <name>" + verified tick; "10 Guests · 4 Bedroom · 4 Bed · 5 Bathrooms" |
| About this place | Description, **Show More** |
| What this place offers | 6 amenities, **Show All Amenities** (dialog grouped by type) |
| Availability | "2 Night <place>", check-in/out date + time, **two-month calendar**, blocked dates disabled |
| Where you'll be | Google map |
| Cancellation Policy | Policy name + text for the chosen dates |
| House Rules | e.g. child-friendly, infant-friendly, smoking; **Show More** |
| Host Information | Host, "Joined in <month year>" |
| Sticky booking card | Price / night (strike-through when discounted), **Check-In Date**, **Check-Out Date**, **Guests**, CTA button, **Total Price** |

**Guests picker:** Adults (age 14 or above, min 1), Children (ages 2–13),
Infants (under 2), Pets; − / + steppers; capped at the property's guest limit.

**CTA by host plan** (`getBookingCta`):

| `planType` | Label | What happens |
|---|---|---|
| `SUBSCRIPTION` (host on the SaaS plan) | **Book with host directly** | Sign in → `booking-lead` → WhatsApp to the host with a prefilled enquiry (property, location, dates, guests, guest name/email/phone) |
| `HH_FULL_SERVICE`, `HH_MANAGED` | **Complete Booking** if `IsInstantBooking`, else **Reserve** | Sign in → `/book/stays/<serialId>?…` checkout |

**APIs**

- `GET property/api/v1/property/booking/<serialId>?checkIn&checkOut&adults&children` — the quote:
  `noOfNights, dateRange[], dateWisePrice[{date, price}], dateWisePriceWithoutDiscount[], avgPriceBeforeDiscount, avgPriceAfterDiscount, priceForAllNightsBeforeDiscount, priceForAllNightsAfterDiscount, priceForAllNightsAfterPromo, taxSubTotal, gstEnabled, gstDisplayMode (exclusive|inclusive), gstTax (%), otherTax, cleaningFee, extraGuestFee, extraGuestFeePerNight, additionalTax, guestAllowed, IsInstantBooking, paymentGatewayEnabled, planType, propertyBlockDates[], lastMinuteDeal`,
  discounts `isFirstBookingDiscount, threeOrMoreDiscount, weeklyDiscount, monthlyDiscount, instantDiscount{value %, startDate, endDate}`.
  Example (managed villa, 2 nights): ₹14,880 → ₹11,160 / night after a 25% instant discount, ₹22,320 for 2 nights + 18% GST (exclusive).
- `GET property/api/v1/property-block-date/<serialId>` → `[{startDate, endDate}]` (greyed in the calendar).
- `GET property/api/v1/property/get-cancellation-policy?checkIn&checkOut&propertySerialId` →
  `{name, description, policyCondition[{dateType: hour, comparisonType, startValue, percentage[{type, refundPercentage}]}]}`
  (Moderate: full refund ≥ 120 h before check-in, none within).
- `POST booking/api/v1/analytics/event` (funnel events: `checkout_started`, `checkout_step`, …).

## 4. Sign-in gate

Both CTAs need an account: `/signup-signin?redirectUrl=<the rooms URL>`:
"Enter Email / WhatsApp Number", captcha, Continue → OTP → back to the property.

## 5. `/book/stays/<serialId>` — checkout ("Complete Payment")

Same query as the property page. Two columns on desktop (one column with
**Edit** links on mobile).

| Left column | Right card |
|---|---|
| ← **Complete Payment**, property title, place | Price / night, strike-through, **Hot Price** badge |
| **Enter your Contact Details**: Full Name, Email ID, country code (+91) + Contact Number — prefilled from the profile; "Booking confirmation will be sent to above email and phone number" | **Check-In Date**, **Check-Out Date** (editable) |
| **Enter GST Details**: ☐ I have GST Number → GST Number, GST Company Name | **Guests** dropdown (adults, children, infants, pets) |
| Travel agents only: **Enter Guest Contact Details** | **Promo Code** + Apply (max 15 chars; Clear once applied; "Promo code applied") |
| Cancellation Policy (for these dates) | **Confirm & Pay** + "By selecting, Confirm & Pay you agree to User Agreement & Terms & Conditions" (opens a drawer) |
| House Rules, Show more | **Total Price** (strike-through original → final) |

Mobile also shows **Your trip** (Date · Edit, Guests · Edit) and
**Price details** (₹/night × N nights, total).

**Checks before submit** (from the host's property settings):
minimum nights, maximum nights, advance-booking window ("You can book this
property only N months in advance"); dates re-checked with
`GET property-block-date/check-block-date?startDate&endDate&propertyId`
("Just Missed It - Not available for these dates, try new dates").

**Submit payload** (instant → `booking/create`, request → `create-booking-request`;
direct-website listings use `…/direct-website/bookings/instant|request`):

```
{ bookingContactDetail: {email, firstName, lastName, phone, countryCode},
  propertyId, checkInDate, checkOutDate, checkInDateTime, checkOutDateTime (UTC, with the property's check-in/out times),
  promoCode, guestDetails: {adult, children, infants, pets},
  guestGSTDetails?: {gstNumber, gstCompanyName}, + marketing attribution }
→ { orderId, bookingNumber, formattedBookingId, bookingId, checkIn, checkOut, propertyId, propertyTitle }
```

**Payment:** Razorpay Checkout opens with `order_id`, amount = total × 100,
name = property title, description "Booking for <title>", guest prefill and
booking notes. On success → `/booking/<bookingNumber>/confirmation` (instant)
or `/booking/<bookingNumber>/request-confirmation` (request: "Thank You — Your
booking request has been sent to the host. Please wait while they review and
respond." + **Go to Trips**). On failure: "Payment Initialization Failed …
Your reservation is safe — please try the payment again" + **Retry Payment**.
Closing the Razorpay modal returns to checkout.

**Other APIs on the page:** `auth/users/profile-info`, `property/preview/<id>`,
`property/booking/<id>` (quote), `get-cancellation-policy`, `promocode/check-code`.

## 6. `/trips` — My trips

Sections, each `GET booking/api/v1/booking/trips?page=1&pageSize=3&status=<s>`
with **View All**: **Ongoing**, **Upcoming**, **Completed**, **Cancelled**,
**Booking requests**. Trip cards show the property and **Hosted By**.
Empty state: "No trips booked … yet!" + **Start searching**.

From a trip (APIs in the same bundle): add / remove **guest details** and an
**emergency contact** (`PUT booking/guest-details`, `PUT booking/guest-emergency`,
`DELETE booking/delete-guest|delete-emergency/<bookingId>/<guestId>`),
**cancel** (`GET booking/cancel-booking-info/<id>` → refund per policy,
`PUT booking/guest-cancel-booking`; requests: `PUT cancel-booking-request/<id>`),
**download invoice PDF** (`booking/generate-pdf`), trip highlights.

## 7. "Book with host directly" (subscription hosts)

After sign-in the button calls `POST property/create-booking-lead`; the reply
holds the host's `whatappUrl`, and the page opens `wa.me/<host>` with this
message (not sent during capture):

```
Dear <host>,
New Enquiry from Homeyhuts, please connect with traveler.
*Property Name* <title> <city, state, country>
*Stay Details* Check-In: DD MMM YYYY  Check-Out: DD MMM YYYY
*Guests* 2 Adults, 1 Child …
*Guest Information* Name · Email · Phone
Thank you!
```

## Bleiben today vs this flow

| Homeyhuts | Bleiben now |
|---|---|
| `/stays` marketplace across all hosts | None: guests reach one property at a time via its link / QR |
| Search (place autocomplete, dates, guests) + filters + map | None |
| Listing card (photo, price/night, total for dates) | None |
| `/rooms/<id>` property page with gallery, amenities, calendar, map, policy, rules, host, sticky booking card | `/p/<slug>`: photos, description, amenities, date + guest picker, room choice, guest form, book |
| Adults / children / infants / pets | Adults / children |
| Quote with discounts, GST, cleaning, extra guest | Nightly price (calendar overrides) + extra guest charge, advance % |
| CTA by plan: WhatsApp enquiry or checkout | Instant booking toggle: pay via Razorpay, or booking request (+ UPI / bank details) |
| Sign-in required to book | Guest books without an account |
| Checkout: prefilled contact, GST details, promo code, min/max nights, advance window, Confirm & Pay | Guest form (name, phone, email, message) → book / pay |
| Confirmation and request-confirmation pages, retry payment | "Booking confirmed!" / "Request sent" in the same page |
| My trips (ongoing, upcoming, completed, cancelled, requests), guest + emergency details, cancel, invoice PDF | None |

## Open decision before building

1. **Marketplace or per-host?** Homeyhuts lists every host together. Bleiben is
   a host SaaS: should "Book your stay" list **all** published Bleiben
   properties (a public marketplace), or only one host's properties (their
   direct-booking site)?
2. **Guest sign-in:** keep booking without an account (Bleiben today), or
   require sign-in like Homeyhuts?
3. **CTA:** copy the WhatsApp "Book with host directly" enquiry for hosts
   without online payments, or keep Bleiben's booking request?
4. **Scope of the first build:** suggested order — `/stays` + search + cards →
   property page redesign → checkout (promo code, guest details) → My trips.
