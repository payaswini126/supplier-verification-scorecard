# VendorVet: verify a new supplier before you pay

**Know who you're paying before you pay.** VendorVet is a full-stack web app for small Indian businesses. It turns a new supplier's GSTIN, PAN, Udyam number and bank details, plus the checks you do yourself (GST portal status, reference calls, a trial order), into a **0–100 trust score**, a list of **red flags** and **safe payment terms**. A fake firm never gets your advance.

![VendorVet landing page with the interactive verification lens](docs/screenshots/landing-desktop.png)

## Live demo
**https://supplier-verification-scorecard.vercel.app** (live once imported on Vercel)

No sign-up. Each browser gets its own demo workspace with 10 seeded suppliers, and you can reset it anytime.

## The problem
Razorpay's **Fix My Itch** list (B2B Services, itch score 76) asks: *"Why can't businesses verify new suppliers before purchasing?"* ([source](https://razorpay.com/m/fix-my-itch/)).

A small buyer usually gets a GSTIN and a bank account on WhatsApp, a price that looks too good, and a request for a 50% advance. There is no single place to check whether the GSTIN is real, whether the PAN inside it belongs to the same business, or whether the bank account is in the supplier's name.

## Why it matters
- **25,009 fake firms** were caught by Central and State GST officers in 2024-25, passing **₹61,545 crore** of fraudulent input tax credit. Over 2023-24 and 2024-25 the total was **42,140 fake firms** and over ₹1.01 lakh crore of fake ITC. ([The Hindu / PTI, 21 Apr 2025](https://www.thehindu.com/business/Economy/central-state-gst-officers-detect-25009-fake-firms-fraudulently-passing-61545-crore-itc-in-fy25/article69476014.ece))
- **59%** of Indian organisations faced financial or economic fraud in the past 24 months, and **50%** of Indian executives call procurement fraud the biggest problem businesses face (29% globally). **34%** had not run anti-corruption audits of their third-party vendors. ([PwC Global Economic Crime Survey 2024, India outlook](https://www.pwc.in/pwcs-global-economic-crime-survey-2024-india-outlook.html))

## Approach
1. **Desk checks run instantly (Identity, 40 pts).** GSTIN format and the GSTN check digit (a weighted base-36 checksum over the first 14 characters), state code decoded and matched to the supplier's address, the PAN inside the GSTIN matched to the PAN given, PAN holder type (4th character: C company, F firm/LLP, P individual…) matched to the declared constitution, PAN 5th character matched to the entity name, and the Udyam number format and state. GSTIN layout follows [CGST Rule 10](https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/rules/cgst_rules/active/chapter3/rule10_v1.00.html) ([explainer](https://indianexpress.com/article/explained/meaning-gstin-pan-based-id-to-simplify-process-boost-collections-of-indirect-tax-4715885/)).
2. **Follow the money (Bank, 15 pts).** IFSC format, payee name vs legal name (token match that ignores "Pvt Ltd", "M/s" and so on), and any bank account **shared with another supplier** in your register (duplicate or collusive vendor).
3. **Real-world evidence (35 pts).** GST portal "Active" status, cancelled cheque or penny-drop, two reference calls, a trial order and a site visit. Each one is logged with a date and a note.
4. **Track record (10 pts).** Years in business and a business email domain rather than a free mailbox.
5. **Verdict and terms.** The score is re-based when a check does not apply. Red flags cap it: a bad GSTIN caps it at 30, a failed GST portal check at 25, and a payee mismatch, shared account or any failed evidence at 45.
   - 🟢 **Ready to buy** (≥ 80, no flags, GST portal *and* bank proof passed): normal terms, up to 30-day credit.
   - 🟡 **Trial only** (50–79): at most 20% advance, first order capped at ₹50,000.
   - 🔴 **Hold payment** (< 50): no advance. The API refuses to mark a red supplier "approved" (HTTP 409).
6. **Next best checks.** Missing checks are ranked by how many points each would add, so the buyer always knows what to do next.

## Features
- Interactive hero: a **verification lens** follows the cursor and reveals which drifting GSTIN chips are fake. Drag a chip to fling it; scroll widens the lens. A HUD counts scanned and flagged chips.
- **Live GSTIN checker** on the landing page and inside the form (server-side check, no third-party lookup).
- **Supplier register**: KPI cards, verdict bars with order value per verdict, most common red flags, average trust by category, search, verdict pill filter (View Transitions), sort, **CSV export** and demo reset.
- **Supplier page**: animated score gauge, verdict and payment terms, next best checks, red flags, score breakdown by group and per check, **evidence log** (morphing "Log evidence" dialog, add and delete), status pills (prospect / trial / approved / blocked), audit trail with the score after each change, edit and delete.
- **Vet a supplier** form with Zod validation errors shown per field, a "use PAN from GSTIN" shortcut and a one-click sample.

## Tech stack
| Layer | Tools |
|---|---|
| Frontend | React 18, TypeScript, Vite, React Router, Motion (framer-motion), Lenis smooth scroll, HTML Canvas, CSS (no UI kit) |
| Backend | Node.js 24, Express 4, Zod validation, Node's built-in SQLite (`node:sqlite`) in `/tmp`, seeded on first use |
| Tests | Vitest + Supertest (19 tests: GSTIN check digit against the published sample `27AAPFU0939F1ZV`, scoring rules, caps, Zod validation, CRUD, evidence, workspace isolation, CSV) |
| Deploy | Vercel classic layout: `client/` static build + `api/index.ts` serverless function re-exporting the Express app |

## How to run
```bash
npm install
npm run dev        # API on :4720, web on :5173 (proxying /api)
npm test           # Vitest
npm run lint       # TypeScript checks for server and client
npm run build      # builds the client into client/dist
```
No environment variables are required. Optional: `SQLITE_FILE` (default `/tmp/vendorvet.db`) and `PORT`.

### API
| Method | Path | What it does |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/meta` | GST state codes, constitutions, evidence kinds, categories |
| POST | `/api/check/gstin` | Analyse one GSTIN (format, state, PAN, check digit) |
| GET / POST | `/api/suppliers` | List with score and verdict (`q`, `verdict`, `sort`) / create (Zod-validated) |
| GET / PATCH / DELETE | `/api/suppliers/:id` | Scorecard, evidence and audit trail / update (409 if approving a red supplier) / delete |
| POST | `/api/suppliers/:id/evidence` | Log evidence (pass or fail) |
| DELETE | `/api/evidence/:id` | Remove evidence |
| GET | `/api/dashboard` | KPIs, verdict mix, top flags, categories |
| GET | `/api/export.csv` | Supplier register as CSV |
| POST | `/api/reset` | Re-seed your demo workspace |

Requests carry an `x-workspace` header (random id kept in the browser), so every visitor gets an isolated demo.

### Deploying on Vercel
Import the repo with **Framework Preset: Other**, Root Directory `./`, and no overrides or env vars. `vercel.json` sets `npm run build`, `client/dist` and the rewrites (`/api/*` → the Express function; everything else except real files → `index.html`).

## Results and impact
In the seeded register of 10 suppliers, VendorVet clears 3 for normal terms, puts 3 on capped trials and holds 4, keeping **₹4.5 lakh of order value** away from suppliers with red flags. It catches:
- a "Pvt Ltd" lead from WhatsApp whose GSTIN fails the check digit (capped at 30),
- a supplier whose GSTIN carries a **different PAN** and who wants payment to an account in another name,
- a proprietor sharing that **same bank account**, a likely linked vendor,
- a logistics firm whose GSTIN is from Maharashtra while its address is in Karnataka,
- a printer whose trial order failed.

Lighthouse (local production build): SEO 100, accessibility 100, best practices 100.

## Screenshots
| | |
|---|---|
| ![Supplier register](docs/screenshots/register-desktop.png) | ![Supplier scorecard with red flags](docs/screenshots/supplier-desktop.png) |
| ![Why it matters bento](docs/screenshots/landing-why.png) | ![Vet a new supplier form](docs/screenshots/new-supplier-desktop.png) |
| ![Mobile landing](docs/screenshots/landing-mobile.png) | ![Mobile register](docs/screenshots/register-mobile.png) |

## Data
All suppliers, people, bank accounts and identifiers in the demo are **SYNTHETIC**. The businesses are fictional, and the GSTINs are generated to pass (or deliberately fail) the check digit. Statistics on the landing page come from the public sources above. VendorVet checks **structure and consistency only**. It does not query the GST portal or any bank, so always confirm "Active" status on the official GST portal. Not legal or tax advice.

## Sources
- Razorpay, *Fix My Itch*, B2B Services: "Why can't businesses verify new suppliers before purchasing?" (itch score 76). https://razorpay.com/m/fix-my-itch/
- The Hindu / PTI (21 Apr 2025), *Central, state GST officers detect 25,009 fake firms fraudulently passing ₹61,545 crore ITC in FY25.* https://www.thehindu.com/business/Economy/central-state-gst-officers-detect-25009-fake-firms-fraudulently-passing-61545-crore-itc-in-fy25/article69476014.ece
- PwC India, *Global Economic Crime Survey 2024, India outlook.* https://www.pwc.in/pwcs-global-economic-crime-survey-2024-india-outlook.html
- CBIC, CGST Rules 2017, Rule 10 (registration certificate / GSTIN). https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/rules/cgst_rules/active/chapter3/rule10_v1.00.html
- The Indian Express, *Meaning GSTIN: PAN-based ID.* https://indianexpress.com/article/explained/meaning-gstin-pan-based-id-to-simplify-process-boost-collections-of-indirect-tax-4715885/

## Credits
- [21st.dev](https://21st.dev/): "Infinite Slider" by ibelick (MIT), recreated as the CSS marquee strip, plus the animated-tabs (sliding thumb) pattern used for the pill toggles.
- [Motion Primitives](https://motion-primitives.com/) (MIT): ideas adapted for Text Effect (word rise), Magnetic buttons, Tilt + Spotlight cards and the Morphing Dialog.
- [Lenis](https://lenis.dev/) (MIT) for smooth scroll, and [Motion](https://motion.dev/) (MIT).
- Fonts: Space Grotesk, Instrument Serif and JetBrains Mono (Google Fonts, OFL).

Built by **Payaswini N** · [GitHub](https://github.com/payaswini126) · [Portfolio](https://payaswini-portfolio-seven.vercel.app/)

## License
MIT
