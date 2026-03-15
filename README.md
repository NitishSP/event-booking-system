# Event Booking System — REST API

A production-quality Event Booking System REST API built with Node.js, Express, and MongoDB. Supports user authentication, role-based access control, event management, ticket booking with atomic concurrency-safe operations, and asynchronous background task processing.

---

## Tech Stack & Why Each Was Chosen

| Technology | Purpose | Why |
|---|---|---|
| **Node.js** | Runtime | Non-blocking I/O, ideal for high-concurrency booking workloads |
| **Express.js** | HTTP framework | Minimal, battle-tested, huge middleware ecosystem |
| **MongoDB + Mongoose** | Database + ODM | Flexible schema, native `$inc` for atomic operations, great for event-driven data |
| **JWT (jsonwebtoken)** | Authentication | Stateless tokens — no server-side session storage, horizontally scalable |
| **bcryptjs** | Password hashing | Industry-standard adaptive hashing with configurable salt rounds |
| **express-validator** | Input validation | Declarative validation chains integrated into Express middleware |
| **helmet** | Security headers | Sets secure HTTP headers (CSP, HSTS, X-Frame, etc.) with zero config |
| **cors** | Cross-origin requests | Configurable CORS policy for frontend integration |
| **morgan** | HTTP logging | Request logging for development and debugging |
| **dotenv** | Configuration | Loads environment variables from `.env` — keeps secrets out of code |
| **nodemon** | Dev tooling | Auto-restarts server on file changes during development |

---

## Architecture & Folder Structure

```
event-booking-system/
├── src/
│   ├── config/
│   │   └── db.js                  # MongoDB connection
│   ├── models/
│   │   ├── User.js                # User schema (organizer / customer)
│   │   ├── Event.js               # Event schema
│   │   └── Booking.js             # Booking schema
│   ├── middleware/
│   │   ├── auth.js                # JWT verification middleware
│   │   ├── roleGuard.js           # Role-based access (organizer / customer)
│   │   └── validate.js            # express-validator result handler
│   ├── controllers/
│   │   ├── auth.controller.js     # Register & login logic
│   │   ├── event.controller.js    # CRUD for events
│   │   └── booking.controller.js  # Create, list, cancel bookings
│   ├── routes/
│   │   ├── auth.routes.js         # /api/auth/*
│   │   ├── event.routes.js        # /api/events/*
│   │   └── booking.routes.js      # /api/bookings/*
│   ├── utils/
│   │   ├── apiResponse.js         # Standardised success/error response helpers
│   │   └── backgroundJobs.js      # Async background task processing
│   └── app.js                     # Express app entry point
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## Design Decisions

### 1. Why async background processing with `setImmediate`

- **Non-blocking**: `setImmediate` defers execution to the next iteration of the event loop, so the API responds to the client immediately without waiting for the background task (email/notification) to complete.
- **Zero infrastructure overhead**: No need for Redis, RabbitMQ, or any external queue service — the background task runs within the same Node.js process.
- **Easy to swap**: The `backgroundJobs.js` module is a clean abstraction. When scaling to production, it can be replaced with BullMQ, RabbitMQ, or AWS SQS by changing only this one file — all controllers stay the same.
- **Sufficient for the use case**: For simulating email/notification side effects (console logs), a full distributed queue adds unnecessary complexity.

### 2. Why JWT for authentication

- **Stateless**: No server-side session store needed. The token itself carries the user identity.
- **Scalable**: Any server instance can verify the token independently — ideal for horizontal scaling behind a load balancer.
- **Standard**: Widely supported across frameworks and languages for API-to-API communication.

### 3. Why MongoDB `$inc` for atomic ticket decrement

```js
await Event.findOneAndUpdate(
  { _id: eventId, availableTickets: { $gte: ticketsBooked } },
  { $inc: { availableTickets: -ticketsBooked } },
  { new: true }
);
```

This single atomic operation both **checks availability** and **decrements** in one step. Two concurrent requests for the last ticket cannot both succeed — MongoDB guarantees only one will match the `$gte` condition. This prevents overselling without application-level locks or transactions.

### 4. Why role middleware is separate from controllers

- **Separation of concerns**: Controllers focus on business logic; authorization is a cross-cutting concern handled in the middleware layer.
- **Reusability**: `requireOrganizer` and `requireCustomer` are composable middleware functions applied to any route with a single line.
- **Testability**: Each middleware can be unit-tested independently of controller logic.

### 5. Consistent API response format

Every endpoint returns:

```json
{ "success": true, "message": "...", "data": { ... } }
{ "success": false, "message": "..." }
```

This makes it trivial for frontend consumers to handle responses uniformly — check `success`, display `message`, consume `data`.

---

## Getting Started

### Prerequisites

- **Node.js** v18+ (LTS recommended)
- **MongoDB** — local instance or cloud (e.g., MongoDB Atlas)

### Installation

```bash
git clone <repo-url>
cd event-booking-system
npm install
cp .env.example .env
```

### Environment Variables

Edit `.env` with your values:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/event-booking
JWT_SECRET=your-super-secret-jwt-key
JWT_EXPIRES_IN=7d
```

| Variable | Description |
|---|---|
| `PORT` | Server port (default: 5000) |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret key for signing JWT tokens |
| `JWT_EXPIRES_IN` | Token expiration (e.g., `7d`, `24h`) |

### Run the Server

```bash
# Development (auto-restart on changes)
npm run dev

# Production
npm start
```

You should see:

```
✅ MongoDB connected: <host>
🚀 Server running on port 5000
```

---

## API Endpoints

### Auth (Public)

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a new user (organizer or customer) |
| POST | `/api/auth/login` | Login and receive JWT token |

### Events

| Method | Endpoint | Auth | Role | Description |
|---|---|---|---|---|
| GET | `/api/events` | No | Any | List all events (sorted by date) |
| GET | `/api/events/:id` | No | Any | Get single event |
| POST | `/api/events` | Yes | Organizer | Create event |
| PUT | `/api/events/:id` | Yes | Organizer (owner) | Update event + notify booked customers |
| DELETE | `/api/events/:id` | Yes | Organizer (owner) | Delete event + cancel all bookings |

### Bookings

| Method | Endpoint | Auth | Role | Description |
|---|---|---|---|---|
| POST | `/api/bookings` | Yes | Customer | Book tickets (atomic) + send confirmation |
| GET | `/api/bookings/my` | Yes | Customer | List my bookings |
| PATCH | `/api/bookings/:id/cancel` | Yes | Customer (owner) | Cancel booking + restore tickets |

---

## Background Tasks

### 1. Booking Confirmation

**Triggered by:** `POST /api/bookings` — after a successful booking.

**What it does:** Runs asynchronously via `setImmediate`, simulating an email notification. Logs to console:

```
📧 [EMAIL] Booking confirmation sent to bob@customer.com for event "Tech Conference 2026" | Tickets: 2 | Total: $99.98
```

### 2. Event Update Notification

**Triggered by:** `PUT /api/events/:id` — after an organizer updates an event.

**What it does:** Queries all customers with confirmed bookings for the event, then runs asynchronously via `setImmediate` to notify each. Logs to console per customer:

```
🔔 [NOTIFY] Bob Customer (bob@customer.com) notified about updates to event "Tech Conference 2026"
```

Both tasks are decoupled from the HTTP response — the API responds instantly while notifications fire in the background on the next event loop tick.
