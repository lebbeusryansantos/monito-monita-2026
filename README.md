# Monito Monita 2026

A modern, mobile-responsive family gift-exchange management website for the annual Christmas Monito Monita. It replaces the previous Google Sheets workflow with structured single-choice wishlist submissions, family honor-system identity confirmation, automated ₱500 budget excess estimates, and organizer audit/export tools, while preserving the traditional physical name-draw ceremony.

---

## 1. Project Purpose

To provide a reliable, organized, and easy-to-use wishlist management platform for the family holiday gift exchange. The application prevents spreadsheet formula mistakes, keeps private Revelation Day tracking sequestered to organizers, and makes everyone's submitted wishlists immediately viewable in one family catalog.

---

## 2. Participant & Organizer Roles

- **Organizer**:
  - Authenticates into the passphrase-protected Organizer Control Center (signed HttpOnly session cookie).
  - Monitors submissions, submission timing (`On Time` / `Late`), and participant edit acknowledgments across the 31-member roster.
  - Adds or clears private organizer notes and can force-delete erroneous wishlists when needed.
  - Tracks confidential Revelation Day fulfillment ("Granted on Dec 25" status and "Picked By" donor assignment).
  - Generates official image-free PDF and 4-worksheet Excel reports.
- **Participant**:
  - Selects their pre-registered name from the 31-member roster (no participant PIN or password required) and confirms whether they are submitting/editing for themselves or on another member's behalf.
  - Submits or edits their single active gift request (or chooses the **Kahit Ano** option).
  - Browses the public family wishlist catalog and the dedicated `/rules` Rulebook page.

---

## 3. Official 2026 Business Rules

### A. Identity & Access
- **Pre-Registered Roster**: 31 pre-registered participants across 11 family groups. Participants cannot self-register arbitrary names.
- **Honor-System Identity Confirmation**: No participant PIN is required. Before entering the submission or edit form, the user confirms whether they are the participant or assisting on the participant's behalf.
- **Fulfillment Secrecy**: Organizer notes, edit acknowledgments, and Revelation Day audit fields ("Granted on Dec 25" and "Picked By") are strictly private to authenticated organizers.

### B. Wishlist Constraints
- **One Gift Option Only**: Each participant is limited to exactly one (1) active gift request (not three choices).
- **Required Fields**: Gift Name, Specifications, Procurement Source, Unit Price, Quantity, and **Step 6: Any other requests?** (mandatory for everyone; enter `N/A` if none), plus an optional gift photo (JPG/PNG, max 5 MB).
- **Kahit Ano Option**: Fixed at ₱500.00 subsidized budget and quantity `1` (₱0 excess), with price/quantity inputs disabled. Step 6 Additional Requests remains required (`N/A` if none).

### C. Fiscal Policy & Calculations
- **Budget Cap**: ₱500.00 subsidized budget per participant.
- **Estimated Total Cost**: `Total Cost = Unit Price × Quantity` (Quantity: 1–10).
- **Estimated Excess**: `Excess = max(0, Total Cost - ₱500)` computed per participant.
- **Vouchers, Discounts & Receipt Settlement**: Website values are estimates. The final purchase receipt after applicable vouchers or discounts is the official reference for any excess payable by the receiver.
- **Validation**: Missing or non-numeric prices are rejected by both client and server validation, never silently converted to ₱0.

### D. Catalog Visibility, Edits & Late Submissions
- **Immediate Publishing**: Confirmed wishlists publish immediately to the public family catalog.
- **Editing**: Editing replaces the active wishlist, preserves the original `submitted_at` timestamp, and displays a subtle `EDITED` badge.
- **Late Submissions**: Submissions made after the deadline are still accepted and displayed with a subtle `LATE` badge. Editing an originally on-time wishlist after the deadline marks it `EDITED` without reclassifying it as `LATE`.

### E. Name-Draw Process
- **Traditional In-Person Draw**: Matching is performed physically. Digital secret matching is out of scope.

---

## 4. Official 2026 Event Schedule & Parameters

| Parameter | Official 2026 Rule | Notes |
| :--- | :--- | :--- |
| **Submission Deadline** | Sunday, December 13, 2026 @ 11:59 PM PHT | Live countdown on homepage; no hard lockout |
| **Late Submissions** | Accepted after deadline | Marked with a subtle `LATE` indicator |
| **Revelation Day** | December 25, 2026 | Give three (3) clues before revealing your pick |
| **Family Roster** | 11 family groups / 31 participants | Pre-registered official family roster |

---

## 5. Technology Stack

- **Framework**: [Next.js](https://nextjs.org/) (App Router, React)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Backend / Database**: [Supabase](https://supabase.com/) (PostgreSQL, Row-Level Security, Storage for gift photos)
- **Hosting & CI/CD**: [Vercel](https://vercel.com/)

---

## 6. Getting Started & Development

### Prerequisites
- [Node.js](https://nodejs.org/) v18.18 or higher (v20+ recommended)
- `npm` (comes bundled with Node.js)

### Installation
Clone the repository and install dependencies:
```bash
git clone https://github.com/lebbeusryansantos/monito-monita-2026.git
cd monito-monita-2026
npm install
```

### Running Locally
Start the development server:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### Building for Production
Create an optimized production bundle:
```bash
npm run build
```

Run the built production server locally:
```bash
npm run start
```

### Deployment to Vercel
1. Push this repository to GitHub.
2. Import the project into your [Vercel Dashboard](https://vercel.com/dashboard).
3. Vercel automatically detects the Next.js framework preset with `npm run build` and zero additional build configuration required.
