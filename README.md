# Wedding Expense Manager

A clean, responsive Wedding Expense Manager built with **React + Vite**, **Tailwind CSS**, **Node.js + Express**, and **MongoDB Atlas** to track wedding vendor expenses, advances paid, outstanding dues, and overall payment progress.

> **Public Access Notice:** This application intentionally has no login or user authentication. Anyone who knows your deployed URL can view, add, edit, or delete expense records. Do not store sensitive secrets or treat records as private on a public URL.

---

## Features

- **Payment Summary Dashboard**
  - Dynamic **Total Amount**, **Total Advance**, **Total Due**, **Vendor Count**, and **Payment Progress Percentage** calculated directly from MongoDB records.
  - Visual progress gauge showing `(Total Paid / Total Amount) × 100`.
- **Expense Management Table**
  - Exact 9-column ledger: **Date**, **Purchase**, **Mobile**, **Amount**, **Advance**, **Due**, **Whose Paid**, **Note**, **Actions**.
  - Search expenses by vendor or purchase name.
  - Filter by **All Expenses**, **Balance Due**, and **Settled**.
  - Edit any expense or delete with confirmation.
- **Add / Edit Wedding Expense Modal**
  - Validated fields: Purchase / Vendor, Date, Mobile, Amount, Advance, Whose Paid, Note.
  - Automatic calculation: `Due = Amount - Advance`.
- **Serverless-Ready REST API**
  - `GET /api/expenses` — Fetch all expenses (with optional `search` and `filter` query params).
  - `POST /api/expenses` — Create a new expense.
  - `PUT /api/expenses/:id` — Update an existing expense.
  - `DELETE /api/expenses/:id` — Delete an expense.
  - `GET /api/dashboard` — Fetch aggregated totals and payment percentages.

---

## Project Structure

```text
├── api/
│   └── index.js                # Vercel serverless entry point wrapping Express app
├── server/
│   ├── app.js                  # Express REST API routes & error handling
│   ├── db.js                   # Cached Mongoose connection helper
│   ├── index.js                # Local Node.js Express server
│   └── models/
│       └── Expense.js          # Mongoose schema for `expenses` collection
├── src/
│   ├── components/
│   │   ├── DeleteConfirmModal.jsx
│   │   ├── ExpenseModal.jsx
│   │   ├── ExpenseTable.jsx
│   │   └── PaymentSummary.jsx
│   ├── services/
│   │   └── api.js              # Frontend API client
│   ├── utils/
│   │   └── formatters.js       # Number and date formatters
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── tests/
│   └── api.test.js             # Automated API & calculation tests
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── vercel.json
└── vite.config.js
```

---

## Local Development

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Create a `.env` file** from `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Paste your MongoDB Atlas connection string into `MONGODB_URI`.

3. **Run frontend and backend together:**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:5000`

4. **Run automated tests:**
   ```bash
   npm test
   ```

---

## Step-by-Step MongoDB Atlas (M0 Free Tier) Setup

1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) and sign in (or create a free account).
2. Click **Create** (or **Build a Database**), select the **M0 Free** tier, choose a cloud provider and nearest region, and click **Create Deployment**.
3. **Create a Database User:**
   - Under **Security → Database Access**, click **Add New Database User**.
   - Choose **Password** authentication, enter a username and strong password (avoid special characters like `@`, `:`, `/` or URL-encode them), and grant **Read and write to any database**.
4. **Configure Network Access:**
   - Under **Security → Network Access**, click **Add IP Address**.
   - Click **Allow Access from Anywhere** (`0.0.0.0/0`) so Vercel serverless functions can connect from dynamic IPs, then click **Confirm**.
5. **Get Your Connection String:**
   - Go to **Database → Connect → Drivers**.
   - Copy the connection string, replace `<password>` with your database user's password, and include a database name such as `wedding_expenses`:
     ```text
     mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/wedding_expenses?retryWrites=true&w=majority&appName=Cluster0
     ```
6. Never commit your `.env` file or real `MONGODB_URI` to GitHub.

---

## Step-by-Step GitHub Setup

1. Create a new repository on [GitHub](https://github.com/new) (e.g., `wedding-expense-manager`). Do **not** initialize with a README if pushing an existing local folder.
2. In your project folder, verify `.env` is ignored by `.gitignore`, then initialize and push:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Wedding Expense Manager"
   git branch -M main
   git remote add origin https://github.com/<your-username>/wedding-expense-manager.git
   git push -u origin main
   ```

---

## Step-by-Step Vercel Deployment Guide

1. Go to [Vercel](https://vercel.com/) and sign in with your **GitHub** account.
2. Click **Add New → Project** and import your `wedding-expense-manager` repository.
3. Keep the detected framework settings (or confirm):
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Expand **Environment Variables** and add:
   - `MONGODB_URI` = your MongoDB Atlas connection string
   - `NODE_ENV` = `production`
5. Click **Deploy**. Vercel will build the React frontend into `dist/` and deploy `/api/index.js` as a Node.js serverless function handling `/api/*`.
6. Once deployed, visit your Vercel URL and add a test expense to confirm persistence in MongoDB Atlas.
