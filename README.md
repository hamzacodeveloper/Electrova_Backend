# Electrova Backend

Electrova eCommerce backend — MongoDB + Express.js + Mongoose.

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Copy environment file
cp .env.example .env

# 3. Start the server
npm run dev

# 4. Visit API docs at http://localhost:4000/api/v1/health
```

## Available Scripts

| Script | Description |
|---|---|
| `npm start` | Start production server |
| `npm run dev` | Start development server with nodemon |
| `npm test` | Run Jest tests |
| `npm run seed` | Seed catalog data from frontend |
| `npm run db:test` | Test MongoDB connection |

## API

All endpoints are under `/api/v1`.

- `GET /api/v1/health` — Health check with database status
- Auth routes: `/api/v1/auth/*`
- Product routes: `/api/v1/products/*`
- Category routes: `/api/v1/categories/*`
- Cart routes: `/api/v1/cart/*`
- Order routes: `/api/v1/orders/*`

## Environment Variables

See `.env.example` for required configuration. Required variables:
- `MONGODB_URI` — MongoDB connection string
- `JWT_SECRET` — Secret for JWT signing
- `JWT_EXPIRES_IN` — Access token expiry
- `JWT_REFRESH_EXPIRES_IN` — Refresh token expiry
- `FRONTEND_ORIGIN` — Frontend origin for CORS

## Project Structure

```
backend/
├── src/
│   ├── app.js          # Express app configuration
│   ├── server.js       # Server startup (starts DB + listens)
│   ├── config/
│   │   ├── env.js      # Environment validation
│   │   ├── database.js # MongoDB connection
│   │   └── cors.js     # CORS configuration
│   ├── models/         # Mongoose schemas
│   ├── controllers/    # Route controllers
│   ├── routes/         # Express routes
│   ├── middleware/     # Custom middleware
│   ├── validators/     # Input validators
│   ├── utils/          # Utility functions
│   ├── constants/      # Application constants
│   ├── jobs/           # Background jobs
│   └── seeders/        # Database seeders
├── uploads/            # Development uploads (not committed)
├── docs/               # Documentation
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Development

- Node.js >= 18.0.0 required
- MongoDB 5.0+ or MongoDB Atlas required
- Uses dotenv for environment variable loading
- CORS configured for frontend origin only (no wildcard with credentials)

## Deployment

See `IMPLEMENTATION_PLAN.md` for phase-by-phase deployment guidance.