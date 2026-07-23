# Store submission copy — affiliate disclosure (triple surface)

Google's Affiliate Ads policy (11 Mar 2025) requires the disclosure on THREE surfaces
with consistent wording. Keep the core phrase identical everywhere:
**"merchants may pay us affiliate commissions."**

## 1. Chrome Web Store listing (top of Overview tab)

> **Affiliate disclosure** — Merchants may pay us affiliate commissions when you
> activate coupons or deals in this extension. We share part of that commission with
> you as points (1 pt = $0.01, redeem when you reach 500 pts = $5.00). We collect the
> items in your cart (name, price, and time) to offer related free gifts. We only
> activate after you click, and only when you get a benefit.

## 2. Pre-install permission rationale (Web Store submission field)

> We fund free coupons by earning affiliate commissions from partner stores when you
> activate a deal. Merchants may pay us affiliate commissions. We only activate after
> you click, and only when you get a benefit — if you close the window, nothing is
> activated.

## 3. In-product surfaces (already shipped in the extension)

- **Overlay Apply button banner:** "Activate ~X% back (≈$0.00 per $10) — merchants pay
  us, you earn rewards." (rate shown BEFORE the cookie fires)
- **Overlay footer (always visible):** "Affiliate disclosure: merchants may pay us
  affiliate commissions."
- **Popup footer (always visible):** same line.
- **Options/settings page:** same line + full explanation.

## Compliance notes (do not remove)

- The affiliate cookie / referral swap fires ONLY on a user click AND a realized
  benefit. It NEVER fires when the user presses X, and it is cleared when the cart
  items or the store change (one gesture = one injection).
- Coupon count in the overlay headline is the live count from our database — do not
  hardcode a marketing number.
- Cart upload is limited to item name, price, currency, and timestamp — never the
  whole page.
