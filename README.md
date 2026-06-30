# Master E Waste Collections

Master E Waste Collections is an e-waste pickup management system with a robust Node.js backend and MongoDB database, designed to connect households and businesses with reliable e-waste collection drivers.

## Problem and Solution

**The Problem:** E-waste (electronic waste) is one of the fastest-growing waste streams globally, containing hazardous materials that harm the environment when disposed of improperly in regular landfills. Consumers often struggle to find convenient, reliable ways to recycle old electronics, leading to hoarding or improper disposal.

**The Solution:** Master E Waste Collections provides a seamless platform that connects users with certified e-waste collection drivers. Users can easily schedule pickups for their old electronics, while drivers can manage and accept pickup requests through an intuitive dashboard. This ensures proper recycling of e-waste, reducing environmental impact and promoting sustainability.

## Features

- User authentication (signup/login) with strict validation
- Pickup request management
- Driver assignment and tracking
- Admin dashboard
- Real-time status updates

## Tech Stack

- **Backend**: Node.js + Express
- **Database**: MongoDB Atlas
- **Frontend**: HTML, CSS, JavaScript
- **Authentication**: bcryptjs

## How to Use the Application

This is a web-based application. You do not need to download or install anything to use the platform. 

**Access the Platform:**
Simply navigate to the following URL in your web browser:
[https://github.com/ayramjeff-star/Public-Ewaste-management-System](https://github.com/ayramjeff-star/Public-Ewaste-management-System)

From the web application, you can:
1. **Sign up** or **Log in** to your account.
2. **Schedule** e-waste pickups if you are a customer.
3. **Manage and accept** pickup requests if you are a registered driver.

## Environment Variables (For Developers)

- `MONGO_URI`: MongoDB Atlas connection string
- `MONGO_ORG_ID`: Organization ID
- `MONGO_DB`: Database name
- `ORG_NAME`: Organization name
- `PORT`: Server port (default: 8000)
- `NODE_ENV`: Environment (development/production)

## API Endpoints

- `POST /api/auth` - User authentication (signup/login)
- `GET /api/pickups` - Get all pickups
- `POST /api/pickups` - Create new pickup
- `GET /api/driver` - Driver bookings
- `POST /api/driver` - Driver actions
- `GET /api/status` - Server and database status

## Running Locally

```bash
npm start
```

## License

MIT
