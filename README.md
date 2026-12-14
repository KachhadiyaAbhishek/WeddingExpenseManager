# VivahBook – Multi-Family Wedding Expense Manager

A full-stack Wedding Expense Manager built with **React + Vite**, **Tailwind CSS**, **Node.js + Express**, and **MongoDB Atlas (Mongoose)** supporting multi-family isolated accounts, shared family login, WhatsApp invitations, multi-transaction payment tracking, full settlement, and Email OTP password recovery.

---

## Key Features

- **Multi-Family Account System & Data Isolation**
  - Each family registers a dedicated account (`familyName`, unique `username`, `recoveryEmail`, shared `passwordHash`).
  - Multiple family members sign in using the same shared family credentials to view and manage the same isolated wedding ledger.
  - Every `Expense`, `ExpenseTransaction`, `FamilyInvitation`, and `PasswordResetOtp` record is strictly scoped by server-verified `familyId`.
- **WhatsApp Family Invitations**
  - Generates cryptographically random invitation tokens (`crypto.randomBytes`), storing only SHA-256 hashes in `family_invitations` with 7-day expiration and one-click revocation.
  - Invitation URLs never contain passwords and never bypass authentication.
- **Session & Password Security**
  - Passwords hashed with `bcryptjs`; sessions stored in `HttpOnly`, `SameSite=Lax`, `Secure` (in production) cookies.
  - **Change Password** verifies current password and increments `tokenVersion` on the `Family` document, immediately invalidating all other active sessions.
  - **Forgot Password with Email OTP** sends a 6-digit OTP via SMTP (`nodemailer`) with a 5-minute MongoDB TTL expiration, 60-second resend cooldown, max 5 verification attempts, and MongoDB-backed rate limiting.
- **Expense, Transaction & Settlement Ledger**
  - Payment Summary gauge (`Total Amount`, `Total Advance`, `Total Due`, `% paid`, `Vendor Count`).
  - Search by vendor name, filter (`All Expenses`, `Balance Due`, `Settled`), and 10-per-page pagination.
  - Multi-transaction payment history (`expense_transactions`), partial/custom installments, **Settle Full Payment**, edit/delete transactions with confirmation, and automatic balance recalculation.

---

## Environment Variables

Copy `.env.example` to `.env` and configure:

```env
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/wedding_expenses?retryWrites=true&w=majority&appName=Cluster0
NODE_ENV=development
PORT=5000
JWT_SECRET=<64-char-random-hex-secret>

# Free-Tier Email OTP SMTP (e.g., Gmail App Password or Brevo free tier)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-gmail-app-password
EMAIL_FROM=VivahBook <your-email@gmail.com>
```

### Setting Up Free Email OTP (Gmail App Password)
1. Enable **2-Step Verification** on your Google Account.
2. Go to **Google Account → Security → App passwords** and create an app password for **Mail**.
3. Set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`, `SMTP_USER=<your-gmail>`, and `SMTP_PASS=<16-char-app-password>`.

---

## Local Development & Testing

```bash
npm install
npm run dev       # Starts Express API (:5000) + Vite React UI (:5173)
npm test          # Runs security, isolation, OTP, invite, and transaction tests
npm run build     # Builds production frontend into dist/
```

---

## Vercel Deployment Checklist

1. Push the repository to GitHub (never commit `.env`).
2. In **Vercel → Project Settings → Environment Variables**, add:
   - `MONGODB_URI`
   - `NODE_ENV=production`
   - `JWT_SECRET` (generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`
3. Trigger a redeploy in Vercel (`vercel.json` builds `dist/` and routes `/api/*` to `/api/index.js`).
