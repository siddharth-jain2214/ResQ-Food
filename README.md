# ResQ-Food 🍽️

A real-time surplus food redistribution platform that connects food vendors with individuals, students, and NGOs to reduce food waste and fight hunger.

![ResQ-Food](https://img.shields.io/badge/ResQ--Food-v1.0.0-green)
![Node.js](https://img.shields.io/badge/Node.js-18+-green)
![React](https://img.shields.io/badge/React-18+-blue)
![MongoDB](https://img.shields.io/badge/MongoDB-6+-green)

## 🌟 Features

- **Real-time Food Listings** - Vendors can post surplus food instantly
- **Interactive Map Discovery** - Find food near you with Leaflet.js maps
- **Time-bound Reservations** - 1-hour pickup window to ensure freshness
- **Impact Dashboard** - Track food saved, meals provided, and CO₂ reduced
- **Role-based Access** - Separate interfaces for Vendors, Users, NGOs, and Admins
- **Rating System** - Build trust through vendor ratings
- **Real-time Updates** - Live listing updates using Socket.io

## 🛠️ Tech Stack

- **Frontend:** React.js, Tailwind CSS, Leaflet.js, Recharts
- **Backend:** Node.js, Express.js
- **Database:** MongoDB
- **Real-time:** Socket.io
- **Authentication:** JWT
- **State Management:** Zustand

## 📋 Prerequisites

- Node.js 18+ 
- MongoDB (local or Atlas)
- npm or yarn

## 🚀 Quick Start

### 1. Clone and Install

```bash
# Clone the repository
git clone https://github.com/yourusername/resq-food.git

# Navigate to project directory
cd resq-food

# Install root dependencies
npm install

# Install server dependencies
cd server && npm install

# Install client dependencies
cd ../client && npm install
```

### 2. Configure Environment

Create a `.env` file in the `server` folder:

```env
MONGODB_URI=mongodb://localhost:27017/resqfood
JWT_SECRET=your_jwt_secret_key
PORT=5000
CLIENT_URL=http://localhost:5173
```

### 3. Start MongoDB

Make sure MongoDB is running locally:

```bash
# On macOS with Homebrew
brew services start mongodb-community

# Or start manually
mongod
```

### 4. Seed Demo Data (Optional)

```bash
cd server
node src/seed.js
```

This creates demo accounts:
- **Admin:** admin@resqfood.com / admin123
- **Vendor:** vendor@demo.com / password123
- **User:** user@demo.com / password123
- **NGO:** ngo@demo.com / password123


### 5. Run the Application

From the root directory:

```bash
# Run both server and client concurrently
npm run dev
```

Or run separately:

```bash
# Terminal 1 - Server
cd server && npm run dev

# Terminal 2 - Client
cd client && npm run dev
```

### 6. Access the Application

- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:5000

## 📁 Project Structure

```
resq-food/
├── client/                 # React Frontend
│   ├── src/
│   │   ├── components/     # Reusable components
│   │   ├── pages/          # Page components
│   │   ├── store/          # Zustand state management
│   │   ├── utils/          # Helper functions
│   │   └── layouts/        # Layout components
│   └── ...
├── server/                 # Node.js Backend
│   ├── src/
│   │   ├── config/         # Database & Cloudinary config
│   │   ├── middleware/     # Auth middleware
│   │   ├── models/         # MongoDB models
│   │   ├── routes/         # API routes
│   │   ├── socket/         # Socket.io handlers
│   │   └── index.js        # Entry point
│   └── ...
├── .gitignore
├── package.json
└── README.md
```

## 🔌 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user

### Listings
- `GET /api/listings` - Get all listings
- `GET /api/listings/map` - Get listings for map view
- `POST /api/listings` - Create listing (Vendor)
- `GET /api/listings/:id` - Get single listing
- `DELETE /api/listings/:id` - Delete listing

### Claims
- `GET /api/claims` - Get user's claims
- `POST /api/claims` - Create claim (reserve food)
- `PUT /api/claims/:id/complete` - Mark as picked up (Vendor)
- `PUT /api/claims/:id/cancel` - Cancel claim

### Analytics
- `GET /api/analytics/impact` - Get community impact stats
- `GET /api/analytics/my-impact` - Get user's impact stats

## 👥 User Roles

| Role | Capabilities |
|------|-------------|
| **User** | Browse listings, claim food, rate vendors |
| **Vendor** | Create listings, manage claims, view analytics |
| **NGO** | Bulk claims, coordinate pickups |
| **Admin** | Manage users, listings, platform analytics |


## 🎨 Screenshots

The application includes:
- Landing page with impact statistics
- Interactive map with food markers
- Listing cards with real-time countdown
- Dashboard with personal impact metrics
- Admin panel for platform management

## 📝 Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017/resqfood` |
| `JWT_SECRET` | Secret for JWT tokens | Required |
| `PORT` | Server port | `5000` |
| `CLIENT_URL` | Frontend URL for CORS | `http://localhost:5173` |
| `CLOUDINARY_*` | Cloudinary credentials | Optional |

## 🔧 Development

### Building for Production
```bash
# Build client
cd client && npm run build
```

## 📄 License

This project is created for educational purposes as part of the Integrated Project at Chitkara University.

## 👨‍💻 Team

- Siddharth Jain (2310992214)
- Vaibhav (2310992392)
- Yojit Patni (2310990923)
- Vinny Paul (2310991242)

---

Made with ❤️ for reducing food waste and feeding communities.
