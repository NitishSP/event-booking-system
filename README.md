# Event Booking System — REST API

A production-quality Event Booking System REST API built with Node.js, Express, MongoDB, and BullMQ. Supports user authentication, role-based access control, event management, ticket booking with atomic concurrency-safe operations, and asynchronous background job processing.

---

## Tech Stack & Why Each Was Chosen

| Technology              | Purpose                | Why                                                                                |
|-------------------------|------------------------|------------------------------------------------------------------------------------|
| **Node.js**             | Runtime                | Non-blocking I/O, ideal for high-concurrency booking workloads                     |
| **Express.js**          | HTTP framework         | Minimal, battle-tested, huge middleware ecosystem                                  |
| **MongoDB + Mongoose**  | Database + ODM         | Flexible schema, native `$inc` for atomic operations, great for event-driven data  |
| **JWT (jsonwebtoken)**  | Authentication         | Stateless tokens — no server-side session storage, horizontally scalable           |
| **bcryptjs**            | Password hashing       | Industry-standard adaptive hashing with configurable salt rounds                   |
| **BullMQ + Redis**      | Background jobs        | Reliable job queue with retries, concurrency control, and persistence              |
| **ioredis**             | Redis client.          | High-performance Redis client required by BullMQ                                   |
| **express-validator**   | Input validation       | Declarative validation chains integrated into Express middleware                   |
| **helmet**              | Security headers       | Sets secure HTTP headers (CSP, HSTS, X-Frame, etc.) with zero config               |
| **cors**                | Cross-origin requests  | Configurable CORS policy for frontend integration                                  |
| **morgan**              | HTTP logging           | Request logging for development and debugging                                      |
| **dotenv**              | Configuration          | Loads environment variables from `.env` — keeps secrets out of code                |
| **nodemon**             | Dev tooling            | Auto-restarts server on file changes during development                            |
--------------------------|------------------------|------------------------------------------------------------------------------------|

## Architecture & Folder Structure

```
event-booking-system/
├── src/
│   ├── config/
│   │   ├── db.js                  # MongoDB connection
│   │   └── redis.js               # Redis (ioredis) connection for BullMQ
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
│   ├── queues/
│   │   ├── bookingQueue.js        # BullMQ queue for booking confirmations
│   │   ├── notificationQueue.js   # BullMQ queue for event update notifications
│   │   └── workers/
│   │       ├── bookingWorker.js       # Processes booking confirmation jobs
│   │       └── notificationWorker.js  # Processes event notification jobs
│   ├── utils/
│   │   └── apiResponse.js         # Standardised success/error response helpers
│   └── app.js                     # Express app entry point
├── .env.example
├── .gitignore
├── docker-compose.yml             # Redis service
├── package.json
└── README.md
```

---

## Design Decisions

### 1. Why BullMQ + Redis over alternatives (Agenda, simple async)

- **Agenda** ties you to MongoDB polling — higher latency and DB load under scale.
- **Simple `async`/`setTimeout`** has no persistence, no retries, and loses jobs on crash.
- **BullMQ** provides: persistent Redis-backed queues, automatic retries with backoff, configurable concurrency, job prioritisation, and dead-letter handling. It's the production standard for Node.js background work.

### 2. Why JWT for authentication

- **Stateless**: No server-side session store needed. The token itself carries the user identity.
- **Scalable**: Any server instance can verify the token independently — perfect for horizontal scaling behind a load balancer.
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
// Success
{ "success": true, "message": "...", "data": { ... } }

// Error
{ "success": false, "message": "..." }
```

This makes it trivial for frontend consumers to handle responses uniformly — check `success`, display `message`, consume `data`.

---

## Getting Started

### Prerequisites

- **Node.js** v18+ (LTS recommended)
- **MongoDB** — local instance or cloud (e.g., MongoDB Atlas)
- **Redis** — local instance or via Docker

### Installation

```bash
# Clone the repository
git clone <repo-url>
cd event-booking-system

# Install dependencies
npm install

# Create environment file
cp .env.example .env
```

### Environment Variables

Edit `.env` with your values:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/event-booking
JWT_SECRET=your-super-secret-jwt-key
JWT_EXPIRES_IN=7d
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
```

| Variable         | Description                          |
|------------------|--------------------------------------|
| `PORT`           | Server port (default: 5000)          |
| `MONGO_URI`      | MongoDB connection string            |
| `JWT_SECRET`     | Secret key for signing JWT tokens    |
| `JWT_EXPIRES_IN` | Token expiration (e.g., `7d`, `24h`) |
| `REDIS_HOST`     | Redis server host                    |
| `REDIS_PORT`     | Redis server port (default: 6379)    |

### Start Redis with Docker

```bash
docker-compose up -d
```

This starts a Redis 7 (Alpine) container on port 6379 with persistent volume storage.

### Run the Server

```bash
# Development (auto-restart on changes)
npm run dev

# Production
npm start
```

You should see:

```
✅ Redis connected
✅ MongoDB connected: localhost
🚀 Server running on port 5000
```

---

## API Endpoints

### Auth (Public)

#### `POST /api/auth/register`

Register a new user.

**Request:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "secret123",
  "role": "customer"
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "_id": "6651...",
      "name": "John Doe",
      "email": "john@example.com",
      "role": "customer",
      "createdAt": "2025-01-01T00:00:00.000Z",
      "updatedAt": "2025-01-01T00:00:00.000Z"
    }
  }
}
```

#### `POST /api/auth/login`

Log in an existing user.

**Request:**
```json
{
  "email": "john@example.com",
  "password": "secret123"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "user": { ... }
  }
}
```

---

### Events

#### `GET /api/events` — Public

Returns all events sorted by date (ascending).

**Response (200):**
```json
{
  "success": true,
  "message": "Events retrieved successfully",
  "data": [
    {
      "_id": "6651...",
      "title": "Tech Conference 2025",
      "description": "Annual tech conference",
      "date": "2025-06-15T09:00:00.000Z",
      "location": "Convention Center",
      "totalTickets": 500,
      "availableTickets": 480,
      "price": 99.99,
      "organizer": { "_id": "6650...", "name": "Jane Org", "email": "jane@org.com" }
    }
  ]
}
```

#### `GET /api/events/:id` — Public

Returns a single event by ID.

#### `POST /api/events` — Organizer only

Create a new event. Requires Bearer token with `organizer` role.

**Headers:** `Authorization: Bearer <token>`

**Request:**
```json
{
  "title": "Tech Conference 2025",
  "description": "Annual tech conference with workshops",
  "date": "2025-06-15T09:00:00.000Z",
  "location": "Convention Center, NYC",
  "totalTickets": 500,
  "price": 99.99
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "_id": "6651...",
    "title": "Tech Conference 2025",
    "availableTickets": 500,
    "totalTickets": 500,
    ...
  }
}
```

#### `PUT /api/events/:id` — Organizer only (owner)

Update an event. Only the organizer who created it can update. Triggers a background notification job to all customers with confirmed bookings.

**Headers:** `Authorization: Bearer <token>`

#### `DELETE /api/events/:id` — Organizer only (owner)

Delete an event. Cancels all associated bookings.

**Headers:** `Authorization: Bearer <token>`

---

### Bookings

#### `POST /api/bookings` — Customer only

Book tickets for an event. Uses atomic `$inc` to prevent overselling.

**Headers:** `Authorization: Bearer <token>`

**Request:**
```json
{
  "eventId": "6651abc...",
  "ticketsBooked": 2
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "Booking created successfully",
  "data": {
    "_id": "6652...",
    "customer": "6650...",
    "event": "6651...",
    "ticketsBooked": 2,
    "totalPrice": 199.98,
    "status": "confirmed"
  }
}
```

#### `GET /api/bookings/my` — Customer only

Returns all bookings for the logged-in customer with populated event details.

**Headers:** `Authorization: Bearer <token>`

**Response (200):**
```json
{
  "success": true,
  "message": "Bookings retrieved successfully",
  "data": [
    {
      "_id": "6652...",
      "event": {
        "_id": "6651...",
        "title": "Tech Conference 2025",
        "date": "2025-06-15T09:00:00.000Z",
        "location": "Convention Center, NYC",
        "price": 99.99
      },
      "ticketsBooked": 2,
      "totalPrice": 199.98,
      "status": "confirmed"
    }
  ]
}
```

#### `PATCH /api/bookings/:id/cancel` — Customer only (owner)

Cancel a booking. Restores available tickets atomically.

**Headers:** `Authorization: Bearer <token>`

**Response (200):**
```json
{
  "success": true,
  "message": "Booking cancelled successfully",
  "data": {
    "_id": "6652...",
    "status": "cancelled",
    ...
  }
}
```

---

## Background Jobs

### Booking Confirmation (`booking-confirmation` queue)

**Triggered by:** `POST /api/bookings` — after a successful booking.

**What it does:** Simulates sending a confirmation email. Prints to console:

```
📧 [EMAIL] Booking confirmation sent to john@example.com for event "Tech Conference 2025" | Tickets: 2 | Total: $199.98
```

### Event Update Notification (`event-notification` queue)

**Triggered by:** `PUT /api/events/:id` — after an organizer updates an event.

**What it does:** Looks up all customers with confirmed bookings for the event and simulates notifying them. Prints to console for each customer:

```
🔔 [NOTIFY] John Doe (john@example.com) notified about updates to event "Tech Conference 2025"
```

Both workers run with `concurrency: 5` and are automatically started when the server boots.
