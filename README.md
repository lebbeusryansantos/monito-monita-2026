# 🎄 Monito Monita 2026

### A Family Christmas Gift Exchange Management Platform

A modern, mobile-responsive web application designed to make our family's annual Christmas Monito Monita more organized, accessible, and convenient.

What started as a spreadsheet-based family activity became an opportunity to build a real-world software solution. Monito Monita 2026 brings wishlist management, gift budgeting, family browsing, organizer tools, and automated notifications into one centralized platform, while preserving the traditional in-person name-draw ceremony.

\<p align="center">
&#x20; \<a href="[https://monito-monita-2026.vercel.app/](https://monito-monita-2026.vercel.app/)">\<strong>🌐 Visit the Live Website\</strong>\</a>
&#x20; \&nbsp; | \&nbsp;
&#x20; \<a href="[https://monito-monita-2026.vercel.app/rules](https://monito-monita-2026.vercel.app/rules)">\<strong>📖 Official Rulebook\</strong>\</a>
&#x20; \&nbsp; | \&nbsp;
&#x20; \<a href="[https://monito-monita-2026.vercel.app/updates](https://monito-monita-2026.vercel.app/updates)">\<strong>📝 Updates & Change History\</strong>\</a>
\</p>

---

## 📌 Table of Contents

- [About the Project](#-about-the-project)
- [The Problem and the Solution](#-the-problem-and-the-solution)
- [Key Features](#-key-features)
- [How It Works](#-how-it-works)
- [Official 2026 Event Rules](#-official-2026-event-rules)
- [Technology Stack](#-technology-stack)
- [Computer Science and Engineering Concepts](#-computer-science-and-engineering-concepts)
- [System Architecture](#-system-architecture)
- [Development Setup](#-development-setup)
- [Deployment and Version Control](#-deployment-and-version-control)
- [Development Journey](#-development-journey)
- [Project Reflection](#-project-reflection)

---

## 🎁 About the Project

Monito Monita 2026 is a family-oriented gift-exchange management platform developed to support our annual Christmas celebration.

The project originated from managing our family's Monito Monita through Google Sheets. While spreadsheets were initially sufficient, maintaining participant information, organizing wishlists, monitoring deadlines, and handling gift-budget calculations gradually became more challenging.

Instead of continuing to expand the spreadsheet workflow, I decided to develop a dedicated website that could handle these responsibilities in a more structured and user-friendly way.

The result is a centralized application where family members can submit and browse gift requests, while organizers can monitor the activity and manage administrative responsibilities.

The application currently supports **31 participants across 11 family groups**.

More importantly, it was built around actual users and an actual use case. The objective was to create something that our family could genuinely use, not simply another demonstration application.

## 💡 The Problem and the Solution

The development of this project was driven by several practical challenges.

| Previous Challenge                             | Application Solution                              |
| ---------------------------------------------- | ------------------------------------------------- |
| Spreadsheet clutter and accidental overwriting | Structured wishlist submission forms              |
| Confusing submission instructions              | A dedicated website with guided submission steps  |
| Manual gift-cost calculations                  | Automatic total and estimated excess calculations |
| Difficulty browsing family wishlists           | A centralized family wishlist catalog             |
| Manual deadline monitoring                     | Submission timestamps and late indicators         |
| Limited organizer visibility                   | A dedicated Organizer Control Center              |
| Repetitive administrative communication        | Automated email notifications                     |
| Scattered event information                    | Public rulebook and change-history pages          |

The goal was not to replace the family tradition itself.

The traditional physical name draw remains part of the celebration. The website simply improves the preparation, organization, and administration behind it.

---

## ✨ Key Features

The application is organized around two primary experiences: one for family participants and another for event organizers.

### 👨‍👩‍👧‍👦 Participant Experience

- **Pre-Registered Participant Roster** – Family members select their existing profiles instead of creating arbitrary accounts.
- **Identity Confirmation** – An honor-system confirmation flow establishes whether someone is submitting for themselves or assisting another participant.
- **Wishlist Submission** – A structured form collects gift names, specifications, procurement information, prices, and quantities.
- **Wishlist Editing** – Participants can update their existing gift requests.
- **One Active Wishlist** – Each participant maintains one active gift request.
- **Optional Gift Images** – Participants can attach JPG or PNG images to help communicate their preferred gift.
- **Kahit Ano Option** – A simplified gift-request option for participants who are comfortable receiving anything within the assigned budget.
- **Family Wishlist Catalog** – A centralized place to browse family gift requests.
- **Mobile-Responsive Interface** – Designed to work across desktop computers, tablets, and mobile devices.
- **Official Rulebook** – A dedicated page containing the event's guidelines and policies.

### 💰 Gift Budget Management

The system automates several calculations to reduce manual work and prevent common spreadsheet errors.

- ₱500 subsidized budget per participant.
- Automatic total-cost computation.
- Quantity-based gift calculations.
- Estimated excess calculations.
- Validation of missing or invalid prices.
- Receipt-based final excess reference.

### 🔐 Organizer Control Center

Organizers have access to a separate protected administrative area.

- Monitor wishlist submissions across the participant roster.
- Track on-time and late submissions.
- Identify edited wishlists.
- Maintain private organizer notes.
- Delete erroneous wishlists when necessary.
- Track confidential Revelation Day fulfillment information.
- Generate PDF reports.
- Generate multi-worksheet Excel reports.

Private organizer information is kept separate from the public participant experience.

### 📧 Automated Email Notifications

The application integrates server-side email delivery to help designated family administrators stay informed.

Notifications are triggered after successful wishlist operations:

- **ADD:** A new wishlist has been submitted.
- **EDIT:** An existing wishlist has been successfully updated.
- **DELETE:** An organizer has successfully deleted a wishlist.

The notification system uses Nodemailer and Gmail SMTP. Email delivery is handled on the server side rather than exposing email credentials to the browser.

### 📚 Transparency and Documentation

- Public event rulebook.
- Public Updates & Change History page.
- Searchable and filterable development history.
- Documented releases and development milestones.

Explore the public history: [Updates & Change History](https://monito-monita-2026.vercel.app/updates).

---

## 🔄 How It Works

### For Family Participants

1. **Visit the Website** – Open the Monito Monita 2026 homepage.
2. **Find Your Profile** – Locate your pre-registered participant card.
3. **Confirm Your Identity** – Indicate whether you are submitting for yourself or assisting another family member.
4. **Submit Your Wishlist** – Complete the gift-request form with the required information.
5. **Browse the Family Catalog** – View the family's submitted gift requests.
6. **Edit When Necessary** – Update your active wishlist if your gift preference changes.

### For Organizers

1. Access the protected Organizer Control Center.
2. Monitor participant submissions and their respective statuses.
3. Check late submissions and edited wishlists.
4. Manage exceptional wishlist situations.
5. Maintain private organizer notes.
6. Monitor Revelation Day fulfillment.
7. Generate reports when necessary.
8. Receive automated email notifications for successful wishlist operations.

Participant-facing features are designed for simplicity, while administrative tools provide the additional controls needed to manage the event.

---

## 📜 Official 2026 Event Rules

The application follows the family's established Monito Monita guidelines.

| Event Parameter     | Official Rule                   |
| ------------------- | ------------------------------- |
| Participants        | 31 members                      |
| Family Groups       | 11 groups                       |
| Subsidized Budget   | ₱500 per participant            |
| Active Wishlist     | One per participant             |
| Maximum Quantity    | 10                              |
| Submission Deadline | December 13, 2026, 11:59 PM PHT |
| Late Submissions    | Accepted and marked accordingly |
| Revelation Day      | December 25, 2026               |

### Wishlist Requirements

Participants provide:

- Gift name.
- Gift specifications.
- Procurement source.
- Unit price.
- Quantity.
- Additional requests or instructions.
- Optional gift image.

The additional-requests section is mandatory. Participants without additional requests may enter `N/A`.

### The Kahit Ano Option

Participants who choose Kahit Ano do not need to specify a particular gift.

The system applies the following fixed values:

- Budget: ₱500.
- Quantity: 1.
- Estimated excess: ₱0.

Gift specifications, price, quantity, image, and procurement details are not required under this option. The additional-requests section remains mandatory.

### Budget Calculations

The application uses the following formulas:

**Total Cost**

`Total Cost = Unit Price × Quantity`

**Estimated Excess**

`Excess = max(0, Total Cost - ₱500)`

The website's calculations are estimates. Applicable vouchers and discounts may change the final amount.

The actual purchase receipt after applicable discounts and vouchers serves as the official reference for determining any excess payable by the recipient.

### Submission and Editing Policies

- Submissions made after the official deadline are accepted and marked `LATE`.
- Editing an existing wishlist preserves its original submission timestamp.
- Edited wishlists receive a subtle `EDITED` indicator.
- An originally on-time wishlist edited after the deadline is marked as edited without automatically being reclassified as a late submission.
- The family wishlist catalog provides access to published gift requests.

### Traditional Name Draw

The actual matching process remains an in-person physical name draw.

The application manages wishlist information and event administration. It does not replace the traditional secret name-draw process.

For the complete guidelines, visit the [Official Rulebook](https://monito-monita-2026.vercel.app/rules).

---

## 🛠️ Technology Stack

The application combines modern frontend development, backend services, relational data management, email integration, and cloud deployment.

| Technology                                                   | Purpose in the Project                                                   |
| ------------------------------------------------------------ | ------------------------------------------------------------------------ |
| [Next.js](https://nextjs.org/)                               | Application framework, routing, rendering, and server-side functionality |
| [React](https://react.dev/)                                  | Component-based user interface development                               |
| [TypeScript](https://www.typescriptlang.org/)                | Static typing and improved code reliability                              |
| [Supabase](https://supabase.com/)                            | Backend services, database access, and file storage                      |
| [PostgreSQL](https://www.postgresql.org/)                    | Relational database for persistent application data                      |
| [Supabase Storage](https://supabase.com/docs/guides/storage) | Storage for uploaded wishlist images                                     |
| [Nodemailer](https://nodemailer.com/)                        | Server-side email delivery                                               |
| Gmail SMTP                                                   | Email transport for automated notifications                              |
| [Git](https://git-scm.com/)                                  | Source code version control                                              |
| [GitHub](https://github.com/)                                | Repository hosting and project history                                   |
| [Vercel](https://vercel.com/)                                | Production hosting and deployment                                        |

### Why These Technologies Matter

**Next.js and React**

Next.js provides the application structure and routing, while React allows the interface to be divided into reusable components. Together, they support the development of interactive user experiences and server-side functionality.

**TypeScript**

TypeScript adds static type checking to JavaScript. It helps identify potential programming errors during development and makes application data structures easier to understand and maintain.

**Supabase and PostgreSQL**

Supabase provides the backend services, while PostgreSQL stores structured application information.

Using a relational database allows participant records, family groups, and wishlist information to be organized and managed through structured relationships.

**Supabase Storage**

The application uses file storage for wishlist images, keeping uploaded media separate from the main relational data.

**Nodemailer and Gmail SMTP**

Nodemailer provides the email-sending functionality, while Gmail SMTP handles message delivery. This integration allows successful wishlist operations to trigger administrative notifications automatically.

**Vercel and GitHub**

GitHub maintains the source code and development history. Vercel hosts the deployed application and integrates with the repository for deployment.

---

## 🧠 Computer Science and Engineering Concepts

Beyond the technologies themselves, this project demonstrates several concepts commonly encountered in Computer Science and software engineering.

### 1. Database Management Systems

The application uses PostgreSQL through Supabase to manage structured information.

Relevant concepts include:

- Relational database design.
- Data modeling and relationships.
- Create, Read, Update, and Delete (CRUD) operations.
- Data validation and integrity.
- Database migrations.
- Persistent data storage.

These concepts are important when developing applications that need reliable and organized information management.

### 2. Full-Stack Web Development

The project involves both frontend and backend responsibilities.

The frontend handles the user experience, while server-side application logic processes requests, validates information, and interacts with backend services.

This demonstrates how different application layers work together to deliver a complete software solution.

### 3. Software Engineering

The application follows practical software engineering principles, including:

- Modular application structure.
- Separation of concerns.
- Reusable components.
- Input validation.
- Error handling.
- Iterative development.
- Testing and debugging.
- Version control.

These practices help make an application easier to maintain, understand, and improve.

### 4. Information Security

The application distinguishes between public participant functionality and protected organizer operations.

Relevant concepts include:

- Authentication and authorization.
- Server-side validation.
- Protected administrative functionality.
- Environment-based secret management.
- Separation of public and private information.

Security is particularly important when an application handles administrative records and confidential event information.

### 5. Data Processing and Business Logic

The application implements rules that translate real-world event requirements into programmatic operations.

Examples include:

- Automated financial calculations.
- Quantity-based computations.
- Deadline and submission-status tracking.
- Data validation.
- PDF and Excel report generation.

This demonstrates how business requirements can be converted into structured application logic.

### 6. Cloud Computing and Deployment

The application uses managed cloud services for its backend, storage, and production hosting.

This demonstrates the practical use of cloud infrastructure in deploying and maintaining a web application beyond a local development environment.

---

## 🏗️ System Architecture

At a high level, the application connects the user interface, server-side processing, persistent data, file storage, and email delivery.

```mermaid
flowchart TD
    U[Family Participants and Organizers]

    subgraph APP["Next.js Application"]
        UI[React User Interface]
        SERVER[Server-Side Logic and Validation]
        ACTIONS[Application Actions]
    end

    subgraph SUPABASE["Supabase Services"]
        DB[(PostgreSQL Database)]
        STORAGE[Image Storage]
    end

    SMTP[Gmail SMTP]
    MAIL[Nodemailer]
    HOST[Vercel Hosting]
    REPO[GitHub Repository]

    U --> UI
    UI --> SERVER
    SERVER --> ACTIONS
    ACTIONS --> DB
    ACTIONS --> STORAGE
    ACTIONS --> MAIL
    MAIL --> SMTP
    HOST --> UI
    REPO --> HOST
```

### Application Flow

1. Family members access the application through the deployed website.
2. The Next.js application presents the participant and organizer interfaces.
3. Server-side logic processes requests and performs validation.
4. Supabase handles persistent data and uploaded images.
5. Successful wishlist operations can trigger email notifications through Nodemailer and Gmail SMTP.
6. Vercel hosts the production application, with GitHub maintaining the source code.

This architecture allows the application to separate user interaction, application processing, data persistence, and external service integration.

---

## 💻 Development Setup

Developers interested in exploring the source code or running the application locally can follow these instructions.

### Prerequisites

- [Node.js](https://nodejs.org/) compatible with the project's Next.js version.
- npm.
- A Supabase project for backend and database services.
- Appropriate environment configuration.

### 1. Clone the Repository

```bash
git clone https://github.com/lebbeusryansantos/monito-monita-2026.git
```

Navigate to the project directory:

```bash
cd monito-monita-2026
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a local `.env.local` file using the repository's `.env.example` as your reference.

Add the required environment variables using your own Supabase project configuration.

For local email notification testing, configure the required Gmail SMTP settings using your own credentials.

**Important:** Never commit `.env.local`, API keys, passwords, or other private credentials to GitHub.

The `.env.example` file contains placeholder configuration names, not production credentials.

### 4. Run the Development Server

```bash
npm run dev
```

Open the application at:

[http://localhost:3000](http://localhost:3000)

### 5. Build for Production

```bash
npm run build
```

### 6. Run the Production Build Locally

```bash
npm run start
```

For the complete list of available scripts and dependencies, refer to `package.json`.

---

## 🚀 Deployment and Version Control

The production application is hosted through Vercel and connected to its GitHub repository.

The general development workflow is:

```mermaid
flowchart LR
    A[Local Development] --> B[Git Commit]
    B --> C[Push to GitHub]
    C --> D[Main Branch]
    D --> E[Vercel Deployment]
    E --> F[Live Application]
```

### Deployment Workflow

1. Make and test changes locally.
2. Commit the changes using Git.
3. Push the changes to the configured GitHub production branch.
4. Vercel detects the repository update and starts a deployment.
5. Once the deployment succeeds, the updated application becomes available online.

This workflow makes it easier to maintain the application, track changes, and publish improvements without manually managing a production server.

---

## 📈 Development Journey

Monito Monita 2026 has evolved through multiple development stages.

What began as a solution to spreadsheet-management problems gradually developed into a more complete platform with participant workflows, administrative tools, database-backed functionality, automated notifications, and public documentation.

The development process involved identifying requirements, implementing features, testing functionality, resolving issues, and continuously improving the application.

Rather than treating the project as a one-time build, it has been maintained through iterative development and deployment.

For a more detailed look at the project's development milestones, improvements, and releases, visit:

[**Explore Updates & Change History →**](https://monito-monita-2026.vercel.app/updates)

---

## 🎓 Project Reflection

This project represents more than the development of a website for a family activity.

It provided an opportunity to apply Computer Science concepts to a problem that exists in everyday life.

Developing Monito Monita 2026 required translating real-world requirements into application features, organizing structured data, implementing business logic, building user interfaces, integrating external services, and maintaining a deployed application.

It also highlighted an important part of software development: a solution is not successful simply because it works technically. It must also be understandable, accessible, and useful to the people who depend on it.

Building for actual family members meant considering different levels of technical familiarity and designing an experience that would make sense beyond the developer's own perspective.

The project continues to serve as a practical demonstration of full-stack web development, database management, software engineering, and problem-solving.

---

## ❤️ Final Note

A family Christmas tradition became an opportunity to build something meaningful.

Monito Monita 2026 brings technology into the preparation and organization of our annual gift exchange, making the experience more structured and convenient while keeping the traditions that make it special.

**Built with purpose, developed through problem-solving, and made for family.**

\<p align="center">   \<strong>🎄 Monito Monita 2026\</strong>   \<br />   \<a href="[https://monito-monita-2026.vercel.app/](https://monito-monita-2026.vercel.app/)">Visit the Live Application\</a>   \<br />\<br />   \<sub>A real-world application built to solve a real-world problem.\</sub> \</p>
