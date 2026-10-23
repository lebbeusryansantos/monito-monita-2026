# Monito Monita 2026

A modern, mobile-responsive family gift-exchange management website for the annual Christmas Monito Monita. It replaces the previous Google Sheets workflow with structured wishlist submissions, private PIN-based identity verification, organizer approval pipelines, and automated budget excess calculations, while preserving the traditional physical name-draw ceremony.

---

## 1. Project Purpose

To provide a secure, organized, and delightful wishlist management platform for the family holiday gift exchange. The application ensures data integrity, eliminates spreadsheet formula accidents, and provides an organizer moderation workflow before wishlists are published to the entire family.

---

## 2. Participant & Organizer Roles

- **Organizer**:
  - Registers and manages participant rosters and family groups.
  - Generates and resets private participant PINs.
  - Reviews, approves, or rejects submitted and edited wishlists.
  - Configures event timelines (submission deadlines, freeze dates).
  - Tracks confidential Revelation Day fulfillment ("Granted" status and "Picked By" donor assignment).
- **Participant**:
  - Selects their pre-registered name from their family group.
  - Authenticates securely using an organizer-assigned private PIN.
  - Submits or edits their single active gift request.
  - Browses the public catalog of organizer-approved family wishlists.

---

## 3. Confirmed Business Rules

### A. Identity & Access
- **Pre-Registered Roster**: Participants cannot self-register arbitrary names; all profiles are established by the organizer.
- **PIN Authentication**: Participants must enter their private organizer-assigned PIN before submitting or editing a wishlist.
- **Fulfillment Secrecy**: Audit fields ("Granted on the Day Itself" and "Picked By") are visible **only** to organizers.

### B. Wishlist Constraints
- **Single Active Request**: Each participant is limited to exactly one (1) active gift request.
- **Required Fields**: Gift Name and Unit Price are mandatory. (Optional: notes/specs, purchase link, product image).
- **Surprise Clause**: Participants may specify "Surprise / Kahit ano" (with optional category or preference notes).

### C. Fiscal Policy & Calculations
- **Budget Cap**: ₱500.00 subsidized baseline per gift.
- **Total Cost Calculation**: `Total Cost = Unit Price × Quantity` (Quantity defaults to 1).
- **Excess Liability**: `Excess = max(0, Total Cost - ₱500)`.
- **Payment Responsibility**: If `Total Cost > ₱500`, the requestor shoulders and reimburses the excess directly to the buyer.
- **Validation**: Missing or non-numeric prices must be flagged as validation errors, never defaulted to ₱0.

### D. Moderation & Visibility
- **Approval Gate**: All new submissions and subsequent edits require organizer approval. New submissions remain `Pending` and invisible until approved.
- **Version Continuity on Edits**: When an already-approved wishlist is revised, the previously approved version remains publicly visible to the family catalog until the organizer approves the new revision.
- **Family Catalog**: Anyone with the family link can view all `Approved` wishlists. Unapproved drafts, rejected requests, and pending initial submissions remain strictly private.
- **Resubmission Flow**: If a request is rejected, the participant is informed and can revise and resubmit.

### E. Name-Draw Process
- **Traditional In-Person Draw**: Matching is performed physically (drawing lots from a bowl with self-redraw rules and intra-family unit swaps allowed). Digital secret matching is out of scope.

---

## 4. Planning Assumptions vs. Configurable Parameters

| Parameter | Baseline Planning Assumption | Production Requirement |
| :--- | :--- | :--- |
| **Submission Freeze** | December 24 @ 11:59 PM | Configurable date/time set by organizer |
| **Revelation Day** | December 25 | Configurable event date |
| **Post-Freeze Edits** | Hard lockout; no participant edits | Organizer override capability |
| **Family Groups** | 10 groups inherited from 2025 | Organizer-editable groupings |

---

## 5. Technology Stack

- **Framework**: [Next.js](https://nextjs.org/) (App Router, React)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Backend / Database**: [Supabase](https://supabase.com/) (PostgreSQL, Row-Level Security, Storage for gift photos)
- **Hosting & CI/CD**: [Vercel](https://vercel.com/)

---

## 6. Remaining Decisions & Recommended Defaults

| # | Decision Item | Recommended Default | Resolution Target |
| :-: | :--- | :--- | :--- |
| **1** | **Post-Deadline Edits** | Hard lockout after the freeze date. Participants cannot edit directly; organizers can reopen an item or make authorized corrections. | Phase 1 (Schema & State Machine) |
| **2** | **PIN Reset Protocol** | Organizers can trigger a PIN reset (generating a new random PIN) without ever viewing existing participant PINs in plain text. | Phase 1 (Auth Architecture) |
| **3** | **Family Group Schema** | Retain the 2025 group structure (Mandaluyong, Laguna, Condo, etc.) as default seeds, with organizer editing capabilities. | Phase 1 (Database Seeding) |
| **4** | **Rejection Feedback** | When rejecting a submission, organizer may optionally include a brief rejection reason (e.g., "broken link", "missing size specification"). | Phase 2 (Organizer Review UI) |
| **5** | **Photo Storage Limits** | Client-side image compression (max 1–2 MB WebP/JPEG) prior to Supabase Storage upload. | Phase 2 (Wishlist Form UI) |
| **6** | **Live Reveal Tooling** | Retain digital reveal order assistance (e.g., randomized presentation sequence / wheel) as an optional organizer feature for Revelation Day. | Phase 3 (Event Day Mode) |

---

## 7. Getting Started & Development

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
