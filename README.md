# 🏡 StayNest

An Airbnb-style property booking platform built with the MERN stack. Browse stays, check availability, pay with Razorpay, save listings to a wishlist, and get travel help from an AI assistant.

**Live demo:** https://staynest-sable.vercel.app

---

## ✨ Features

- **Browse and search listings** by category, city, price, bedrooms, guest capacity, and text search
- **Listing details** with image gallery, amenities, host information, reviews, and an interactive map
- **Interactive maps** using Leaflet and OpenStreetMap, with price markers for listings
- **Availability checks** for selected check-in and check-out dates
- **Availability polling** during checkout, so the app can detect when another booking makes the selected dates unavailable
- **Booking and payments** with Razorpay; the server verifies payment signatures before confirming a booking
- **Concurrent booking protection** using a per-listing lock and a MongoDB transaction during payment confirmation
- **My Bookings** page with booking cancellation
- **Reviews and ratings** for confirmed bookings, with database constraints to prevent duplicate reviews
- **Authentication** with JWT, bcrypt password hashing, and email verification
- **Wishlist** saved to the user's account
- **AI travel assistant** powered by Google Gemini through a backend API
- **Security middleware** with Helmet security headers and API rate limits
- **Dark and light mode** with saved preference
- **Responsive UI** built with Tailwind CSS, with a booking success animation

---

## 🛠️ Tech Stack

| Layer     | Technologies                                                        |
| --------- | ------------------------------------------------------------------- |
| Frontend  | React 18, Vite, React Router v6, Tailwind CSS, Axios, React-Leaflet |
| Backend   | Node.js, Express, Mongoose, JWT, bcryptjs                            |
| Database  | MongoDB                                                              |
| Payments  | Razorpay                                                             |
| AI        | Google Gemini API                                                    |
| Email     | Nodemailer with optional SMTP configuration                          |
| Hosting   | Vercel (frontend); backend can run on Render, Railway, or a similar Node host |

---

## 📁 Project Structure

```text
staynest/
├── client/                     # React + Vite frontend
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── common/          # Header, Footer, layout, chat, modal, loading UI
│   │   │   ├── listing/         # Listing cards, booking card, reviews, filters
│   │   │   ├── map/             # Single- and multi-listing maps
│   │   │   └── payment/         # Payment form, summary, success UI, confetti
│   │   ├── context/             # Authentication, theme, and wishlist state
│   │   ├── hooks/               # Listing, booking, review, and availability hooks
│   │   ├── pages/               # Home, listing, checkout, auth, bookings, wishlist
│   │   ├── services/api.js      # Axios instance and JWT request interceptor
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── vite.config.js
│   └── package.json
├── server/                      # Express API
│   ├── config/                  # MongoDB connection
│   ├── controllers/             # Auth, listing, booking, payment, chat, wishlist
│   ├── middleware/              # JWT auth, validation, rate limits, error handling
│   ├── models/                  # User, Listing, Booking, Review
│   ├── routes/
│   ├── utils/                   # Availability, booking locks/events, email
│   ├── seed.js                  # Sample listings seeder
│   └── index.js
├── package.json                 # Root scripts to run client and server together
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- MongoDB; use a replica-set-enabled deployment for payment confirmation transactions
- A [Razorpay](https://razorpay.com) account (test mode keys are fine)
- A [Google Gemini API key](https://aistudio.google.com/) for the AI assistant
- SMTP credentials if you want verification emails sent through an email provider

### 1. Clone the repository

```bash
git clone https://github.com/Aniket-063/Staynest.git
cd Staynest
```

### 2. Install dependencies

```bash
npm install
npm run install:all
```

### 3. Set up environment variables

Create `server/.env`:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=a_long_random_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173

RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
USD_TO_INR=90

GEMINI_API_KEY=your_gemini_api_key
# Optional comma-separated model list:
# GEMINI_MODELS=your_primary_model,your_fallback_model

# Optional SMTP configuration for real verification emails.
# Without these, the verification link is logged by the server.
EMAIL_HOST=smtp-relay.brevo.com
EMAIL_PORT=587
EMAIL_USER=your_smtp_username
EMAIL_PASS=your_smtp_password
EMAIL_FROM=your_sender_email
```

`USD_TO_INR` defaults to `90` if it is not set. SMTP settings are optional for local development; without them, the server logs a simulated verification link.

The frontend uses the local API URL by default. To override it, create `client/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

Never commit `.env` files. They are listed in `.gitignore`.

### 4. (Optional) Seed the database with sample listings

```bash
cd server
node seed.js
```

> **Note:** The seed script clears existing listings, reviews, and bookings before adding sample listings.

### 5. Run the app

From the root folder, start both the client and server:

```bash
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:5000
- Health check: http://localhost:5000/api/health

---

## 🔌 API Overview

| Method | Endpoint                                      | Auth | Description |
| ------ | --------------------------------------------- | ---- | ----------- |
| POST   | `/api/auth/register`                          | No   | Register and start email verification |
| POST   | `/api/auth/login`                             | No   | Log in and receive a JWT |
| GET/POST | `/api/auth/verify-email`                     | No   | Verify an email using its token |
| POST   | `/api/auth/resend-verification`               | No   | Resend the verification email |
| GET    | `/api/auth/me`                                | Yes  | Get the current user |
| PUT    | `/api/auth/me`                                | Yes  | Update the current user's name or avatar |
| GET    | `/api/listings`                               | No   | List and filter listings |
| GET    | `/api/listings/:id`                           | No   | Get a listing |
| GET    | `/api/listings/:id/availability`              | No   | Check availability for dates |
| GET    | `/api/listings/:id/reviews`                   | No   | Get listing reviews |
| POST   | `/api/listings`                               | Yes  | Create a listing |
| PUT    | `/api/listings/:id`                           | Yes  | Update a listing owned by the user |
| DELETE | `/api/listings/:id`                           | Yes  | Delete a listing owned by the user |
| POST   | `/api/listings/:id/reviews`                   | Yes  | Add a review for a confirmed booking |
| GET    | `/api/bookings/my`                            | Yes  | Get the logged-in user's bookings |
| GET    | `/api/bookings/host`                          | Yes  | Get bookings for the user's listings |
| PATCH  | `/api/bookings/:id/cancel`                    | Yes  | Cancel a booking |
| GET    | `/api/payments/availability/:listingId/wait`   | Yes  | Long-poll for availability changes |
| POST   | `/api/payments/create-order`                  | Yes  | Create a Razorpay order and pending booking |
| POST   | `/api/payments/verify`                        | Yes  | Verify payment and confirm the booking |
| GET    | `/api/wishlist`                               | Yes  | Get saved listings |
| GET    | `/api/wishlist/ids`                           | Yes  | Get saved listing IDs |
| POST   | `/api/wishlist/:listingId`                    | Yes  | Add a listing to the wishlist |
| DELETE | `/api/wishlist/:listingId`                    | Yes  | Remove a listing from the wishlist |
| POST   | `/api/chat`                                   | Yes  | Send chat history to the Gemini assistant |

---

## 💳 Testing Payments

The app uses Razorpay. Configure Razorpay test keys in `server/.env` to test checkout.

- **Card:** `4111 1111 1111 1111`, any future expiry, any CVV
- **UPI:** `success@razorpay`

The server calculates the booking total and converts it to INR using `USD_TO_INR` before creating the Razorpay order.

---

## ☁️ Deployment

### Frontend

1. Deploy the `client` directory to Vercel.
2. Set `VITE_API_URL` to your deployed backend URL followed by `/api`.
3. Configure a Vercel SPA rewrite to serve `index.html` for client-side routes such as `/login` and `/listing/:id`.

### Backend

1. Deploy the `server` directory as a Node.js web service. The start command is `npm start`.
2. Configure the server environment variables listed above.
3. Set `CLIENT_URL` to the deployed frontend origin so CORS permits requests from it.
4. Use a MongoDB deployment that supports transactions for booking confirmation.

---

## 🔒 Security and Booking Concurrency

- Passwords are hashed with bcryptjs, and protected API routes use JWT authentication.
- Email verification tokens are stored as hashes and expire after 24 hours.
- Razorpay payment signatures are checked on the server using HMAC.
- Helmet adds common HTTP security headers.
- Express rate limits API requests: 300 requests per 15 minutes globally, 5 failed login attempts per 15 minutes, 10 registrations per hour, 5 verification-email requests per hour, and 10 chat requests per minute. The limit handler returns a `retryAfter` value.
- These rate limits help restrict repeated requests; they are not a complete defense against distributed denial-of-service attacks. The configured limiter uses the process's default in-memory store.
- Checkout availability uses a long-poll request that waits up to 25 seconds for a relevant booking confirmation before checking again.
- Payment confirmation uses a per-listing lock, lock renewal, conflict checks, and a MongoDB transaction to prevent overlapping bookings from being confirmed concurrently.
- Availability notifications use an in-process event emitter. In a multi-instance deployment, each server process has its own event emitter.

---

## 🗺️ Roadmap

- [ ] Host dashboard to create and manage listings
- [ ] Booking confirmation emails
- [ ] Image upload for listings

---

## 👤 Author

**Aniket**
GitHub: [@Aniket-063](https://github.com/Aniket-063)

---

## 📄 License

This project is for learning and portfolio purposes.
