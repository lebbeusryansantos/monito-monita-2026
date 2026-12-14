/**
 * Monito Monita 2026 — Public Updates & Change History Data
 *
 * ============================================================================
 * MAINTENANCE GUIDE FOR FUTURE UPDATES
 * ============================================================================
 * Whenever a new feature, modification, fix, improvement, or removal is
 * deployed to production:
 *
 * 1. Add a new entry at the TOP of `CHANGELOG_ENTRIES` (newest first).
 *    NEVER erase, overwrite, or rewrite previous historical entries.
 * 2. Only add an entry AFTER the change is actually deployed and verified
 *    in production — never pre-announce unshipped work as "Released".
 * 3. Use the exact verified deployment date (Philippine Time, Asia/Manila)
 *    and set `dateStatus: 'released'`. Use `'development'` only for
 *    historical milestones whose exact public deployment date cannot be
 *    verified.
 * 4. Write in plain, family-friendly language. NEVER include:
 *    - Commit hashes, internal file paths, or database migration filenames
 *    - API keys, secrets, credentials, or authentication internals
 *    - Internal security vulnerability details or private organizer data
 * 5. Keep categories strictly to:
 *    'added' | 'changed' | 'improved' | 'fixed' | 'removed'
 * ============================================================================
 */

export type ChangelogCategory = 'added' | 'changed' | 'improved' | 'fixed' | 'removed';

export type ChangelogDateStatus = 'released' | 'development';

export interface ChangelogChangeItem {
  category: ChangelogCategory;
  title: string;
  description: string;
}

export interface ChangelogEntry {
  /** Stable unique identifier for the milestone */
  id: string;
  /** Human-readable date shown on the timeline */
  dateLabel: string;
  /** Month grouping label (e.g., "December 2026") */
  monthGroup: string;
  /** Distinguishes verified public deployments from earlier development milestones */
  dateStatus: ChangelogDateStatus;
  /** Optional verified phase or milestone label (never invented) */
  phaseLabel?: string;
  /** Public headline for this milestone */
  title: string;
  /** Plain-language summary shown even when details are collapsed */
  summary: string;
  /** Categorized list of verified changes */
  changes: ChangelogChangeItem[];
}

export const CHANGELOG_CATEGORY_META: Record<
  ChangelogCategory,
  {
    label: string;
    description: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  added: {
    label: 'Added',
    description: 'New features and capabilities',
    badgeClass: 'bg-emerald-50 text-emerald-900 border-emerald-300',
    dotClass: 'bg-emerald-600',
  },
  changed: {
    label: 'Changed',
    description: 'Existing features or rules that were modified',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-300',
    dotClass: 'bg-amber-600',
  },
  improved: {
    label: 'Improved',
    description: 'Usability, layout, clarity, and printing enhancements',
    badgeClass: 'bg-sky-50 text-sky-900 border-sky-300',
    dotClass: 'bg-sky-600',
  },
  fixed: {
    label: 'Fixed',
    description: 'Bugs, calculation errors, and corrections',
    badgeClass: 'bg-rose-50 text-rose-900 border-rose-300',
    dotClass: 'bg-rose-600',
  },
  removed: {
    label: 'Removed',
    description: 'Earlier features or workflows that were discontinued',
    badgeClass: 'bg-stone-100 text-stone-800 border-stone-300',
    dotClass: 'bg-stone-600',
  },
};

/**
 * Verified historical timeline of Monito Monita 2026, ordered newest first.
 *
 * Date accuracy note:
 * - Entries marked `dateStatus: 'released'` correspond to verified public deployments.
 * - Entries marked `dateStatus: 'development'` correspond to recorded development
 *   completion dates where the exact public sharing or deployment timestamp is not
 *   separately recorded.
 */
export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    id: '2026-12-14-wishlist-card-action-button-fix',
    dateLabel: 'December 14, 2026',
    monthGroup: 'December 2026',
    dateStatus: 'released',
    title: 'Improved Wishlist Card Action Buttons & Mobile Tap Reliability',
    summary:
      'Separated the identity confirmation text from the action button on participant wishlist cards and fixed mobile tap issues so every part of the button activates cleanly without accidental text selection or truncation.',
    changes: [
      {
        category: 'changed',
        title: 'Separated Identity Prompt and Action Button',
        description:
          'Moved the identity confirmation question above the button so submitted wishlist cards clearly display "Is this your wishlist, [Name]?" followed by "Edit My Wishlist", and unsubmitted cards display "Are you [Name]?" followed by "Submit My Wishlist".',
      },
      {
        category: 'fixed',
        title: 'Mobile Tap Activation & Accidental Text Highlighting',
        description:
          'Fixed a mobile issue where tapping the wishlist card button could highlight the text in blue instead of activating the button, and separated the card-detail tap area from the footer action area so taps always trigger the intended control.',
      },
      {
        category: 'improved',
        title: 'Full-Button Click Area, Sizing & Readability',
        description:
          'Made the entire button surface—text, icon, and surrounding padding—consistently tappable with a comfortable touch height, non-selectable interactive labels, and clear text that does not awkwardly truncate on phones, tablets, or desktops.',
      },
    ],
  },
  {
    id: '2026-12-14-simplified-homepage-and-navigation',
    dateLabel: 'December 14, 2026',
    monthGroup: 'December 2026',
    dateStatus: 'released',
    title: 'Simplified Public Homepage & Streamlined Navigation',
    summary:
      'Replaced the information-heavy landing view with a welcoming two-card homepage and a cleaner upper navigation bar so family members of all ages can immediately submit or edit a wishlist or browse all family wishlists.',
    changes: [
      {
        category: 'changed',
        title: 'Welcoming Two-Card Homepage',
        description:
          'Introduced a clean starting page centered on two prominent, fully clickable rectangular cards—SUBMIT / EDIT WISHLIST and VIEW WISHLISTS—that sit side by side on desktop and tablet screens and stack neatly on mobile phones.',
      },
      {
        category: 'improved',
        title: 'Guided Name Selection & Post-Submit Homepage Return',
        description:
          'Clicking SUBMIT / EDIT WISHLIST opens a simple participant dropdown grouped by family with a live status preview for new or existing wishlists, and saving or updating a wishlist returns participants to the homepage with a clear confirmation banner.',
      },
      {
        category: 'improved',
        title: 'Streamlined Upper Navigation Bar',
        description:
          'Simplified the sticky upper navigation bar to keep essential destinations (Home, Rulebook, and Organizer) easy to reach without crowding the header, while keeping catalog browsing, wishlist submission, and Updates & Change History accessible.',
      },
      {
        category: 'improved',
        title: 'Preserved Catalog Visibility, Drafts & Exchange Rules',
        description:
          'Retained all existing catalog viewing modes (Grid, List, and Table), filters, visibility of missing and late submissions, automatic draft saving and recovery, ₱500 budget calculations, and identity confirmation workflows.',
      },
    ],
  },
  {
    id: '2026-12-12-christmas-tracker-operational-hardening',
    dateLabel: 'December 12, 2026',
    monthGroup: 'December 2026',
    dateStatus: 'released',
    title: 'Christmas Day Tracker Reliability & Data Protection',
    summary:
      'Hardened the Christmas Day Gift Tracker against accidental loss of unsaved edits, mid-event session expiration, simultaneous organizer overwrites, and duplicate save taps in preparation for December 25.',
    changes: [
      {
        category: 'improved',
        title: 'Unsaved Changes Protection & Export Warnings',
        description:
          'Added a clear unsaved-changes banner and confirmation prompts before refreshing, locking, leaving the tracker, closing the tab, or exporting Excel and CSV backups while unsaved edits are still pending.',
      },
      {
        category: 'fixed',
        title: 'Draft Preservation on Session Expiry & Bounded Renewal',
        description:
          'Preserved all unsaved organizer edits if a session expires with an in-place re-authentication dialog so work can be saved without retyping, and added activity-based session renewal within a bounded event-day lifetime.',
      },
      {
        category: 'improved',
        title: 'Concurrent Edit Protection, Duplicate-Save Guard & Export Safety',
        description:
          'Protected against simultaneous organizer overwrites with clear conflict notices and one-click latest-record refresh, prevented accidental duplicate saves on the same recipient, and added safe spreadsheet text handling to Excel backups.',
      },
    ],
  },
  {
    id: '2026-12-12-responsive-christmas-day-gift-tracker',
    dateLabel: 'December 12, 2026',
    monthGroup: 'December 2026',
    dateStatus: 'released',
    title: 'Responsive Christmas Day Gift Tracker',
    summary:
      'Redesigned the Christmas Day Gift Tracker layout across desktop, iPad/tablet, and mobile screens to eliminate horizontal scrolling while keeping all recipient fields, dropdowns, notes, Quick Actions, and exports easy to use on December 25.',
    changes: [
      {
        category: 'fixed',
        title: 'Eliminated Horizontal Scrolling on Desktop and Tablets',
        description:
          'Replaced the oversized wide table layout with a proportional full-width desktop table that wraps long gift names, specifications, and organizer notes cleanly inside the screen width with zero sideways scrolling.',
      },
      {
        category: 'improved',
        title: 'Automatic Responsive Cards on Tablet Portrait & Mobile',
        description:
          'Automatically adapts narrower screens—including iPad portrait and phones—to spacious touch-friendly recipient cards with clear pricing grids, comfortable dropdowns and notes inputs, and full access to Quick Actions and change history.',
      },
      {
        category: 'improved',
        title: 'Responsive Tracker Header & Collapsible Mobile Filters',
        description:
          'Streamlined the top toolbar and filter controls across all screen sizes, adding a collapsible Filters toggle on phones while keeping search, Unassigned counts, Reset Filters, exports, and Lock easy to reach.',
      },
    ],
  },
  {
    id: '2026-12-12-organizer-roster-filtering-and-sorting',
    dateLabel: 'December 12, 2026',
    monthGroup: 'December 2026',
    dateStatus: 'released',
    title: 'Organizer Roster Filtering and Sorting',
    summary:
      'Added multi-criteria filtering and deterministic sorting strictly for the Organizer Dashboard roster so organizers can quickly review all 31 submitted wishlists by family group, submission date, gift price, edit status, or participant name without affecting the public catalog.',
    changes: [
      {
        category: 'added',
        title: 'Organizer-Only Multi-Criteria Roster Filters',
        description:
          'Added combined filtering above the organizer roster for case-insensitive participant name search, family group selection, submission status (Original, Edited, On Time, Late, and Late & Edited), Philippine Time submission date range, and optional minimum/maximum gift price range.',
      },
      {
        category: 'added',
        title: 'Dedicated Deterministic Roster Sorting',
        description:
          'Added a dedicated sort menu supporting newest or oldest submissions, highest or lowest gift prices, participant names A–Z or Z–A, and recently or least recently edited wishlists, with consistent tie-breaking by participant name.',
      },
      {
        category: 'improved',
        title: 'Active Filter Indicators, Match Counter & Quick Reset',
        description:
          'Displayed live matching participant counts, removable active filter chips, a one-click Clear Filters button, helpful empty-state guidance, and a responsive layout for desktop and mobile while keeping public pages and participant data untouched.',
      },
    ],
  },
  {
    id: '2026-12-11-organizer-notes-and-roster-improvements',
    dateLabel: 'December 11, 2026',
    monthGroup: 'December 2026',
    dateStatus: 'released',
    title: 'Improved Organizer Notes and Roster Management',
    summary:
      'Repaired and expanded private organizer notes so organizers can add, edit, and remove notes for every participant through a dedicated dialog, and polished the Wishlist Roster & Monitor table for cleaner alignment, readability, and mobile presentation.',
    changes: [
      {
        category: 'fixed',
        title: 'Dedicated Private Organizer Notes Dialog',
        description:
          'Fixed the organizer note workflow by introducing a dedicated, centered note-entry dialog with character limits, input validation, and clear saving feedback so organizers can reliably add, edit, update, and remove private notes.',
      },
      {
        category: 'added',
        title: 'Organizer Notes for All Participants',
        description:
          'Expanded private organizer notes to support every registered participant on the roster—including those who have not yet submitted a wishlist—with reliable cloud persistence that remains available after refreshing the dashboard.',
      },
      {
        category: 'improved',
        title: 'Wishlist Roster Table Alignment, Currency & Gift Inspection',
        description:
          'Refined column alignment, row spacing, and vertical consistency across the Wishlist Roster & Monitor table so costs, excess amounts, and status labels remain neatly readable on single lines, while long gift names stay tidy and can be inspected in full through an accessible detail dialog.',
      },
      {
        category: 'improved',
        title: 'Note Display, Controls & Responsive Roster Layout',
        description:
          'Improved how saved organizer notes and action controls appear in each row with expandable long-note views, responsive table scrolling that preserves readability on smaller screens, and cleaner mobile roster cards.',
      },
      {
        category: 'improved',
        title: 'Privacy, Data Separation & Non-Disruptive Note Handling',
        description:
          'Stored organizer notes separately from published wishlists while keeping them restricted to authorized organizers and hidden from the public catalog. Existing notes were preserved safely, and saving or editing organizer notes never alters participant wishlist edit timestamps or triggers wishlist email notifications.',
      },
    ],
  },
  {
    id: '2026-12-10-wishlist-draft-autosave-and-recovery',
    dateLabel: 'December 10, 2026',
    monthGroup: 'December 2026',
    dateStatus: 'released',
    title: 'Wishlist Draft Autosave and Recovery',
    summary:
      'Added automatic draft saving, a Save and Finish Later option, and cross-device recovery so participants can fill out their wishlists comfortably without worrying about losing progress.',
    changes: [
      {
        category: 'added',
        title: 'Automatic Draft Saving',
        description:
          'Wishlist form progress is automatically saved as participants enter or update their information, accompanied by a subtle status indicator showing when changes are saving or safely saved.',
      },
      {
        category: 'added',
        title: 'Save and Finish Later',
        description:
          'Added a dedicated "Save and Finish Later" option so participants can pause an unfinished wishlist, leave the website, and return whenever they are ready to complete it.',
      },
      {
        category: 'added',
        title: 'Draft Recovery & Smart Step Restoration',
        description:
          'Participants who refresh, accidentally close the browser, or navigate away can pick up right where they left off with restored fields and automatic navigation back to the next relevant step.',
      },
      {
        category: 'added',
        title: 'Cross-Device Draft Synchronization & Discard Control',
        description:
          'Drafts are stored securely in the cloud so participants can retrieve their unfinished progress on another device after confirming their name, with a confirmed option to discard an abandoned draft anytime.',
      },
      {
        category: 'improved',
        title: 'Private Draft Storage, Published Wishlist & Notification Protection',
        description:
          'Unfinished drafts remain strictly private and never appear in the public catalog. Editing an existing wishlist keeps the published version intact until changes are explicitly submitted, and saving drafts never triggers wishlist email notifications.',
      },
    ],
  },
  {
    id: '2026-12-10-submission-countdown-and-responsive-nav',
    dateLabel: 'December 10, 2026',
    monthGroup: 'December 2026',
    dateStatus: 'released',
    title: 'Improved Submission Experience and Responsive Navigation',
    summary:
      'Updated the official wishlist submission deadline with a live hours-minutes-seconds countdown, kept submissions open after the deadline, and fixed navigation spacing and sticky scrolling across desktop, iPad, and mobile devices.',
    changes: [
      {
        category: 'changed',
        title: 'Updated Official Submission Deadline',
        description:
          'Updated the official wishlist submission deadline to Friday, December 11, 2026, at 11:59 PM Philippine Time across the homepage, wishlist form, Rulebook, Organizer Dashboard, and exported reports, while keeping submissions and edits open after the deadline.',
      },
      {
        category: 'added',
        title: 'Live Hours, Minutes & Seconds Countdown',
        description:
          'Added a prominent live countdown timer on the homepage and a compact timer inside the wishlist form showing the remaining hours, minutes, and seconds in Philippine Time, switching to a friendly "DEADLINE REACHED — SUBMISSIONS ARE STILL OPEN!" message once the deadline arrives.',
      },
      {
        category: 'fixed',
        title: 'iPad Branding and Navigation Overlap',
        description:
          'Fixed a layout issue on iPad screens where the Wishlists navigation button overlapped with the Monito Monita branding, restoring clear spacing in both portrait and landscape orientations.',
      },
      {
        category: 'improved',
        title: 'Responsive Navigation for Desktop, Tablet, and Mobile',
        description:
          'Refined header layouts for every screen size: desktop displays all main links cleanly, tablet and iPad portrait keep Wishlists and My Wishlist easy to tap with secondary links in a More menu, and mobile uses a single compact top header with an accessible collapsible menu drawer.',
      },
      {
        category: 'improved',
        title: 'Sticky Top Navigation While Scrolling',
        description:
          'Improved the top navigation bar so key actions stay smoothly accessible at the top of the screen while scrolling across desktop browsers, phones, and iPad Safari without covering page content.',
      },
    ],
  },
  {
    id: '2026-12-08-automated-email-notifications',
    dateLabel: 'December 8, 2026',
    monthGroup: 'December 2026',
    dateStatus: 'released',
    title: 'Automated Email Notifications',
    summary:
      'Added automated email notifications to keep designated family administrators informed whenever a participant submits, edits, or has their wishlist deleted.',
    changes: [
      {
        category: 'added',
        title: 'Wishlist Submission Email Alerts',
        description:
          'Added automatic email notifications sent to designated family administrators whenever a participant successfully submits a new wishlist.',
      },
      {
        category: 'added',
        title: 'Wishlist Edit Email Alerts',
        description:
          'Added automatic email notifications whenever an existing wishlist is successfully updated by a participant.',
      },
      {
        category: 'added',
        title: 'Wishlist Deletion Email Alerts',
        description:
          'Added automatic email notifications whenever an organizer deletes a wishlist entry.',
      },
      {
        category: 'improved',
        title: 'Timely & Privacy-Minded Family Awareness',
        description:
          'Improved administrative awareness with clear Philippine Time alerts showing only the participant name, family group, action, and website link—without exposing gift details, pricing, photos, or private notes.',
      },
    ],
  },
  {
    id: '2026-12-08-post-bunutan-roster-deadline',
    dateLabel: 'December 8, 2026',
    monthGroup: 'December 2026',
    dateStatus: 'released',
    phaseLabel: 'Post-Bunutan Update',
    title: 'Added Leah & Eon and Updated Wishlist Deadline',
    summary:
      'Expanded the official family roster to 31 participants after the bunutan and moved the wishlist deadline one week earlier.',
    changes: [
      {
        category: 'added',
        title: 'Additional Family Participants',
        description:
          'Added Leah to the Macalinao-Garcia Family and Eon to the Egot-Villanueva Family, bringing the official 2026 roster to 31 participants across 11 family groups.',
      },
      {
        category: 'changed',
        title: 'Earlier Wishlist Submission Deadline',
        description:
          'Updated the official submission deadline from December 20 to Sunday, December 13, 2026, at 11:59 PM Philippine Time across the countdown, Rulebook, exports, and late-submission tracking.',
      },
    ],
  },
  {
    id: '2026-12-08-tracker-navigation-hotfix',
    dateLabel: 'December 8, 2026',
    monthGroup: 'December 2026',
    dateStatus: 'released',
    phaseLabel: 'Bunutan Day Fix',
    title: 'Smoother Organizer Tracker Navigation',
    summary:
      'Made opening the Christmas Day Gift Tracker feel immediate on the first tap and clarified its return button.',
    changes: [
      {
        category: 'improved',
        title: 'Instant Loading Feedback on Tracker Shortcut',
        description:
          'Added immediate loading feedback when opening the Christmas Day Gift Tracker from the Organizer Dashboard and prevented accidental duplicate clicks while the page loads.',
      },
      {
        category: 'changed',
        title: 'Clearer Return Button Label',
        description:
          'Renamed the tracker navigation button from "Back to Catalog" to "Back to Main Page" so it accurately reflects where it leads.',
      },
    ],
  },
  {
    id: '2026-12-01-christmas-day-gift-tracker',
    dateLabel: 'December 1, 2026',
    monthGroup: 'December 2026',
    dateStatus: 'released',
    title: 'Christmas Day Gift Tracker',
    summary:
      'Introduced a dedicated organizer tool built for phones and tablets to coordinate gift handovers on Christmas Day.',
    changes: [
      {
        category: 'added',
        title: 'Private Organizer Gift Tracking Page',
        description:
          'Created a mobile- and tablet-friendly workspace where organizers can record who picked each participant, gift fulfillment progress, final outcomes, and notes during the Christmas gathering.',
      },
      {
        category: 'added',
        title: 'Tracker Summary & Spreadsheet Exports',
        description:
          'Added quick summary filters and CSV/Excel exports for organizer record-keeping while keeping all gift-assignment details strictly private from the public catalog.',
      },
    ],
  },
  {
    id: '2026-12-01-printer-friendly-pdf',
    dateLabel: 'December 1, 2026',
    monthGroup: 'December 2026',
    dateStatus: 'released',
    title: 'Printer-Friendly Black-and-White PDF Report',
    summary:
      'Redesigned the exported organizer PDF to save paper and ink when printing copies for the family.',
    changes: [
      {
        category: 'improved',
        title: 'Short Bond Monochrome Print Layout',
        description:
          'Formatted the official wishlist PDF for Short Bond / US Letter paper in crisp black and white with compact spacing, clear family group dividers, and text-only status labels.',
      },
    ],
  },
  {
    id: '2026-12-01-catalog-multi-view',
    dateLabel: 'December 1, 2026',
    monthGroup: 'December 2026',
    dateStatus: 'released',
    title: 'Grid, List, and Table Views for the Family Catalog',
    summary:
      'Gave family members three different ways to browse and compare everyone’s wishlists.',
    changes: [
      {
        category: 'added',
        title: 'Catalog View Switcher',
        description:
          'Added Grid (cards), List (compact vertical rows), and Table (structured overview) viewing modes to the Family Catalog so everyone can browse in the style most comfortable for them.',
      },
      {
        category: 'improved',
        title: 'Consistent Status & Price Scanning',
        description:
          'Aligned submitted, awaiting, edited, late, and excess-budget indicators across all three catalog layouts on desktop and mobile.',
      },
    ],
  },
  {
    id: '2026-12-01-reliability-accuracy-overhaul',
    dateLabel: 'December 1, 2026',
    monthGroup: 'December 2026',
    dateStatus: 'released',
    phaseLabel: 'Quality & Reliability Update',
    title: 'Calculation Fixes, Accurate Edit Labels, and Safer Saving',
    summary:
      'Completed a broad polish pass to make budget math, edit badges, gift photos, exports, and simultaneous editing more reliable.',
    changes: [
      {
        category: 'fixed',
        title: 'Export Excess Calculation for Gifts Under ₱500',
        description:
          'Fixed a calculation bug in exported reports so gifts costing less than ₱500 never produced negative excess figures.',
      },
      {
        category: 'fixed',
        title: 'Separate Organizer Notes from Participant Edits',
        description:
          'Ensured that private organizer notes no longer cause an untouched participant wishlist to falsely show an EDITED label in the public catalog.',
      },
      {
        category: 'improved',
        title: 'Protection Against Accidental Overwrites',
        description:
          'Added safeguards so if two family members open and edit the same wishlist at the same time, an older screen cannot silently overwrite a newer saved update.',
      },
      {
        category: 'improved',
        title: 'Clearer Peso Symbols & Philippine Time in Exports',
        description:
          'Improved PDF and Excel formatting so Philippine Peso (₱) amounts, family names, and Philippine Time submission timestamps display cleanly.',
      },
      {
        category: 'fixed',
        title: 'Rulebook Links, Photo Cleanup & Stability',
        description:
          'Corrected outdated instructions and Rulebook navigation links, improved automatic cleanup of replaced gift photos, and updated the underlying website platform for reliability.',
      },
    ],
  },
  {
    id: '2026-11-08-rulebook-and-flow-polish',
    dateLabel: 'November 8, 2026',
    monthGroup: 'November 2026',
    dateStatus: 'development',
    title: 'Dedicated Official Rulebook Page & Main-Page Flow Polish',
    summary:
      'Launched a standalone Rulebook page so family members can review all gift-exchange rules anytime without digging through messages.',
    changes: [
      {
        category: 'added',
        title: 'Official Rulebook Page (/rules)',
        description:
          'Published a dedicated public Rulebook explaining the ₱500 budget cap, single-choice wishlist format, Kahit Ano rules, deadline guidelines, excess settlement examples, and Christmas Day clues.',
      },
      {
        category: 'added',
        title: 'Quick Navigation & Back-to-Top Controls',
        description:
          'Added direct links to the Rulebook from the navigation bar and wishlist form, along with Back-to-Top buttons for easier reading on phones.',
      },
      {
        category: 'improved',
        title: 'Streamlined Main-Page Submission & Status Badges',
        description:
          'Refined participant switching, logout flow, and understated status indicators across the main catalog and wishlist details.',
      },
    ],
  },
  {
    id: '2026-11-03-countdown-confirmations-late-tracking',
    dateLabel: 'November 3, 2026',
    monthGroup: 'November 2026',
    dateStatus: 'development',
    phaseLabel: 'Phase 18',
    title: 'Identity Confirmation, Live Countdown & Late Tracking',
    summary:
      'Added a clear confirmation step before submitting or editing, a live deadline countdown, and considerate tracking for edits and late entries.',
    changes: [
      {
        category: 'added',
        title: 'Self vs. On-Behalf Confirmation Prompt',
        description:
          'Added a confirmation step asking whether you are submitting or updating your own wishlist or assisting another family member, helping prevent accidental changes to someone else’s entry.',
      },
      {
        category: 'added',
        title: 'Live Deadline Countdown & Late/Edited Badges',
        description:
          'Added the live submission countdown banner (initially targeting December 20, 2026, at 11:59 PM PHT) along with understated EDITED and LATE labels while preserving original submission dates.',
      },
      {
        category: 'fixed',
        title: 'Kahit Ano Price Lock & Required Additional Requests',
        description:
          'Locked price and quantity inputs for Kahit Ano entries at the ₱500 subsidized budget (quantity 1) while keeping Additional Requests required (enter N/A if none).',
      },
    ],
  },
  {
    id: '2026-10-25-gift-photo-uploads-and-export-cleanup',
    dateLabel: 'October 25, 2026',
    monthGroup: 'October 2026',
    dateStatus: 'development',
    phaseLabel: 'Phases 16–17',
    title: 'Optional Gift Photo Uploads & Cleaner Image-Free Exports',
    summary:
      'Added optional gift reference photos on the website, then removed embedded images from PDF and Excel exports so printed sheets stay crisp and lightweight.',
    changes: [
      {
        category: 'added',
        title: 'Optional Gift Photo Uploads',
        description:
          'Enabled participants to attach an optional JPG or PNG reference photo (up to 5 MB) to their wishlist so buyers can easily spot the exact item.',
      },
      {
        category: 'removed',
        title: 'Embedded Photos in PDF and Excel Exports',
        description:
          'Removed embedded gift photos from exported PDF and Excel reports after initial testing so downloaded files stay compact, fast, and easy to print while photos remain viewable on the website.',
      },
      {
        category: 'fixed',
        title: 'Photo Upload Size Handling',
        description:
          'Fixed upload handling so valid gift photos within the 5 MB limit upload smoothly without unexpected rejections.',
      },
    ],
  },
  {
    id: '2026-10-25-guided-form-and-friendly-copy',
    dateLabel: 'October 25, 2026',
    monthGroup: 'October 2026',
    dateStatus: 'development',
    phaseLabel: 'Phases 12–15',
    title: 'Guided Step-by-Step Wishlist Form & Friendlier Wording',
    summary:
      'Rebuilt the wishlist form into clear progressive steps with simpler everyday wording and helpful navigation touches.',
    changes: [
      {
        category: 'improved',
        title: 'Step-by-Step Guided Form & Rule Agreement',
        description:
          'Organized the wishlist form into guided steps that unlock as required fields are completed, added a rules agreement confirmation, a reset option, and a Back-to-Top button.',
      },
      {
        category: 'changed',
        title: 'Required Additional Requests Field (N/A Supported)',
        description:
          'Made the Additional Requests field required for every wishlist—including Kahit Ano—with clear guidance to type "N/A" if there are no extra notes.',
      },
      {
        category: 'improved',
        title: 'Warmer Family-Friendly Copy',
        description:
          'Simplified form instructions and refreshed the website footer with warm, everyday language suitable for all ages.',
      },
      {
        category: 'fixed',
        title: 'Participant Name Spelling Correction',
        description:
          'Corrected the roster spelling of Yheen-yhan across the website and participant records.',
      },
    ],
  },
  {
    id: '2026-10-25-organizer-exports-and-cleanup',
    dateLabel: 'October 25, 2026',
    monthGroup: 'October 2026',
    dateStatus: 'development',
    title: 'Official PDF & Excel Exports and Organizer Cleanup Tools',
    summary:
      'Gave organizers one-click official reports and a safe way to remove mistaken wishlist entries.',
    changes: [
      {
        category: 'added',
        title: 'Official PDF & 4-Sheet Excel Export System',
        description:
          'Added organizer-only downloads generating a formatted PDF reference copy and a multi-sheet Excel workbook with automatic roster, budget, and group summaries.',
      },
      {
        category: 'added',
        title: 'Organizer Wishlist Removal Safeguard',
        description:
          'Added a confirmed organizer option to remove erroneous or duplicate test wishlists cleanly when a family member needs a fresh start.',
      },
    ],
  },
  {
    id: '2026-10-25-mobile-friendly-and-direct-card-flow',
    dateLabel: 'October 25, 2026',
    monthGroup: 'October 2026',
    dateStatus: 'development',
    title: 'Mobile & iPad Redesign + Direct Card Submission',
    summary:
      'Optimized every screen for smartphones and tablets and shortened the steps to submit or update a wishlist.',
    changes: [
      {
        category: 'improved',
        title: 'Phone & Tablet-Friendly Navigation and Modals',
        description:
          'Added a thumb-friendly bottom navigation bar on mobile devices and refined cards, dialogs, and organizer views for comfortable viewing on phones and iPads.',
      },
      {
        category: 'improved',
        title: 'Submit or Edit Directly from Any Family Card',
        description:
          'Allowed participants to start submitting or updating a wishlist straight from their name card in the Family Catalog without going through an extra selection step.',
      },
      {
        category: 'fixed',
        title: 'Clean Reset When Toggling Kahit Ano',
        description:
          'Fixed a form bug where switching Kahit Ano on or off could accidentally carry over previous gift details, price, or quantity.',
      },
    ],
  },
  {
    id: '2026-10-24-live-database-and-public-status',
    dateLabel: 'October 24, 2026',
    monthGroup: 'October 2026',
    dateStatus: 'development',
    phaseLabel: 'Phase 2 & Phase 8',
    title: 'Live Cloud Storage, Automatic Budget Math & Submission Progress',
    summary:
      'Moved from local prototype data to a permanent cloud database so every family member’s wishlist saves live and calculates ₱500 budget totals automatically.',
    changes: [
      {
        category: 'added',
        title: 'Live Cloud Storage & Automatic ₱500 Excess Math',
        description:
          'Connected the website to persistent storage with automatic total-cost and excess-over-₱500 calculations, while strictly keeping private organizer notes and Revelation Day records separated from the public catalog.',
      },
      {
        category: 'added',
        title: 'Public Submission Progress & Required Gift Details',
        description:
          'Displayed who has already submitted and who is still awaiting submission across the family catalog, and required clear gift specifications, store/source details, and structured Kahit Ano preferences.',
      },
      {
        category: 'improved',
        title: 'Organizer Sign-In & Wishlist Saving Reliability',
        description:
          'Refined organizer sign-in handling and improved feedback when submitting or updating wishlists.',
      },
    ],
  },
  {
    id: '2026-10-24-honor-system-and-immediate-publishing',
    dateLabel: 'October 24, 2026',
    monthGroup: 'October 2026',
    dateStatus: 'development',
    title: 'Switched to Family Honor System & Immediate Publishing',
    summary:
      'Removed early prototype barriers so family members can share their wishlists easily while keeping organizer oversight in place.',
    changes: [
      {
        category: 'removed',
        title: 'Prototype 4-Digit Participant PIN Screen',
        description:
          'Removed the prototype’s 4-digit participant PIN requirement so family members no longer need to remember or request an individual PIN code to submit or update a wishlist.',
      },
      {
        category: 'changed',
        title: 'Immediate Catalog Publishing with Ongoing Organizer Oversight',
        description:
          'Removed the prototype’s blocking pre-publication "Pending Approvals Queue" so confirmed wishlists appear immediately in the Family Catalog, while organizers continue reviewing submissions, monitoring ₱500 budget rules, and adding private review notes when guidance is needed.',
      },
    ],
  },
  {
    id: '2026-10-23-official-2026-roster',
    dateLabel: 'October 23–24, 2026',
    monthGroup: 'October 2026',
    dateStatus: 'development',
    title: 'Migrated to Official 2026 Family Roster (29 Members, 11 Groups)',
    summary:
      'Replaced prototype sample entries with the actual 2026 family member roster and organized everyone into 11 family groups.',
    changes: [
      {
        category: 'changed',
        title: 'Real 2026 Family Roster & 11 Family Groups',
        description:
          'Updated the prototype’s initial sample groupings to the real 2026 family roster of 29 pre-registered participants across 11 family groups, starting with empty wishlists for the new Christmas season.',
      },
    ],
  },
  {
    id: '2026-10-23-initial-prototype',
    dateLabel: 'October 23, 2026',
    monthGroup: 'October 2026',
    dateStatus: 'development',
    phaseLabel: 'Project Beginnings',
    title: 'Initial Monito Monita 2026 Website Prototype',
    summary:
      'Started building a dedicated family website to replace the previous 2025 Google Sheets and PDF wishlist workflow.',
    changes: [
      {
        category: 'added',
        title: 'Transition from 2025 Google Sheets & PDF Workflow',
        description:
          'Built the first working visual prototype of Monito Monita 2026 to replace manual spreadsheet editing—preventing accidental formula mistakes while preserving our traditional physical name-draw ceremony, ₱500 subsidized budget, and one-gift-option format.',
      },
      {
        category: 'added',
        title: 'Core Catalog, Wishlist Form & Organizer Workspace',
        description:
          'Established the initial Family Catalog with group filtering and gift detail modals, single-choice wishlist entry form with automatic budget preview, and a separate Organizer Dashboard prototype.',
      },
    ],
  },
];

export interface ChangelogSummaryStats {
  totalMilestones: number;
  totalChangeItems: number;
  releasedCount: number;
  developmentMilestoneCount: number;
  categoryCounts: Record<ChangelogCategory, number>;
}

export function getChangelogSummaryStats(
  entries: ChangelogEntry[] = CHANGELOG_ENTRIES
): ChangelogSummaryStats {
  const categoryCounts: Record<ChangelogCategory, number> = {
    added: 0,
    changed: 0,
    improved: 0,
    fixed: 0,
    removed: 0,
  };

  let totalChangeItems = 0;
  let releasedCount = 0;
  let developmentMilestoneCount = 0;

  for (const entry of entries) {
    if (entry.dateStatus === 'released') {
      releasedCount += 1;
    } else {
      developmentMilestoneCount += 1;
    }

    for (const item of entry.changes) {
      categoryCounts[item.category] += 1;
      totalChangeItems += 1;
    }
  }

  return {
    totalMilestones: entries.length,
    totalChangeItems,
    releasedCount,
    developmentMilestoneCount,
    categoryCounts,
  };
}
