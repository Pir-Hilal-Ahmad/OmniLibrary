# OmniShelf - The Library

A MERN library website. Anyone can browse and read books online, organised into sections (categories). Readers and admins each have their own login and signup. Admins add, edit and delete books and sections.
live link https://omni-library-eight.vercel.app
## Features

- Public home page with a search box, category chips and one shelf per section
- Built-in PDF reader on every book page, plus a download button
- Reader accounts: sign up with an emailed 6-digit code or with Google, log in, save books to **My Library**
- Admin accounts: separate login and signup (signup needs a secret admin code)
- Admin dashboard: add and manage sections, upload a PDF and optional cover, edit and delete books
- JWT auth (7 days), bcrypt-hashed passwords, role checks on every admin API

## Setup

Requires Node 18+ and a MongoDB (local or Atlas).

```bash
# 1. Backend
cd server
cp .env.example .env      # then edit MONGO_URI, JWT_SECRET, ADMIN_SIGNUP_CODE
npm install
npm run seed              # optional: adds starter sections (Fiction, Science, ...)
npm run dev               # http://localhost:5000

# 2. Frontend (new terminal)
cd client
cp .env.example .env
npm install
npm run dev               # http://localhost:5173
```

## Creating the first admin

Open http://localhost:5173/admin/signup and register with the `ADMIN_SIGNUP_CODE` from `server/.env`.
Then use the Admin Dashboard to add sections and books.

## API summary

| Method | Route | Access |
| --- | --- | --- |
| POST | `/api/auth/signup`, `/api/auth/login` | public (readers) |
| POST | `/api/auth/admin/signup`, `/api/auth/admin/login` | admin (signup needs code) |
| GET | `/api/auth/me` | logged in |
| GET | `/api/books?q=&category=` | public |
| GET | `/api/books/:id` | public |
| POST/PUT/DELETE | `/api/books`, `/api/books/:id` | admin (multipart: `file` PDF, `cover` image) |
| POST | `/api/books/:id/favorite` | logged in |
| GET | `/api/books/mine/favorites` | logged in |
| GET | `/api/categories` | public |
| POST/DELETE | `/api/categories`, `/api/categories/:id` | admin |

## Before going live

- Use strong `JWT_SECRET` and `ADMIN_SIGNUP_CODE` values; set `CLIENT_URL` to your real domain.
- Uploaded files live in `server/uploads/` unless Supabase is configured (see below). Hosts with temporary disks (Render free, Heroku) delete that folder on every restart, so use Supabase when deployed.
- Only upload books you have the right to share (public domain, your own, or licensed).

## Putting it online

**1. Supabase (file storage)**
1. Create a free project at supabase.com.
2. Go to Storage, create a bucket named `library` and make it **Public**.
3. From the project's API settings copy the Project URL and the secret (service_role) key.
4. Put them in the server settings as `SUPABASE_URL` and `SUPABASE_SERVICE_KEY`. Never put this key in the client or on GitHub.

**2. Backend on Render**
Push the project to GitHub, then create a Web Service from the repo with Root Directory `server`, Build Command `npm install`, Start Command `npm start`. Add the environment variables from `server/.env.example` (use strong values for `JWT_SECRET` and `ADMIN_SIGNUP_CODE`). In MongoDB Atlas keep Network Access open to `0.0.0.0/0`.

**3. Website on Vercel**
Import the same repo with Root Directory `client` and add `VITE_API_URL` set to your Render URL (no trailing slash). Then set `CLIENT_URL` on Render to your Vercel URL and redeploy the backend.

Free Render services sleep after 15 minutes of no traffic, so the first visit after a quiet period takes about a minute.

## Sign-up code by email and "Continue with Google"

Reader sign-up sends a 6-digit code to the person's email (valid 10 minutes, 5 tries, 60 second wait before resending). Readers can also use **Continue with Google**. Admin sign-up still uses the secret admin code only.

**Testing on your computer:** leave all the email settings empty. The code is then printed in the server terminal.

**Email when deployed:** Render's free tier blocks SMTP (Gmail), so use Brevo's web API. Create a free Brevo account, add and verify a sender email, create an API key, then set `BREVO_API_KEY` and `MAIL_FROM` on the server.

**Google:** in Google Cloud Console create an OAuth client ID of type *Web application*, add your site addresses (for example `http://localhost:5173` and your Vercel URL) under Authorized JavaScript origins, then set the same client ID as `GOOGLE_CLIENT_ID` (server) and `VITE_GOOGLE_CLIENT_ID` (client). Leave `VITE_GOOGLE_CLIENT_ID` empty to hide the Google button.
