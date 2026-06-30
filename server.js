require('dotenv').config({ override: true });
const express = require('express');
const path = require('path');
const { MongoClient, ObjectId } = require('mongodb');
const dns = require('dns');
// Use reliable DNS servers for MongoDB Atlas SRV resolution in this environment.
dns.setServers(['1.1.1.1', '9.9.9.9']);
const bcrypt = require('bcryptjs');

const app = express();
const port = process.env.PORT || 8000;
const mongoUri = process.env.MONGO_URI || 'mongodb+srv://ayramjeff_db_user:Ap2dMAQ4nwDQmTEM@cluster0.hpzzg9v.mongodb.net/?appName=Cluster0';
const organizationId = process.env.MONGO_ORG_ID || '69dd5dc463b513e109c19572';
const mongoDbName = process.env.MONGO_DB || organizationId;
const organizationName = process.env.ORG_NAME || 'Master E Waste Collections';

const client = new MongoClient(mongoUri, { useUnifiedTopology: true });
let db;
let usersCollection;
let bookingsCollection;

function toObjectId(id) {
  if (!id) return null;
  try {
    return new ObjectId(id);
  } catch {
    return null;
  }
}

async function connectDb() {
  await client.connect();
  db = client.db(mongoDbName);
  usersCollection = db.collection('users');
  bookingsCollection = db.collection('bookings');
  await usersCollection.createIndex({ email: 1 }, { unique: true });
  await bookingsCollection.createIndex({ status: 1 });
  await bookingsCollection.createIndex({ created_at: -1 });
  console.log(`Connected to MongoDB database: ${mongoDbName}`);
}

app.use(express.json());
app.use(express.static(path.join(__dirname)));

app.get('/api/admin', (req, res) => {
  if (req.query.check) {
    return res.json({ loggedIn: false });
  }
  return res.json({ success: false, message: 'Invalid admin request' });
});

app.post('/api/admin', async (req, res) => {
  const { action, password } = req.body;
  if (action === 'login') {
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
    if (password === adminPassword) {
      return res.json({ success: true });
    }
    return res.json({ success: false, message: 'Incorrect admin password.' });
  }

  if (action === 'logout') {
    return res.json({ success: true });
  }

  return res.json({ success: false, message: 'Invalid action.' });
});

function validateName(name) {
  if (typeof name !== 'string') return false;
  const trimmed = name.trim();
  // Only letters (unicode), spaces, hyphens, apostrophes
  const allowedCharsRegex = /^[\p{L}\s'-]*$/u;
  if (!allowedCharsRegex.test(trimmed)) return false;

  // Split by space/hyphen and check parts
  const parts = trimmed.split(/[\s-]+/).filter(p => p.length > 0);
  if (parts.length < 2) return false;
  
  // Each part must be at least 2 characters of letters/apostrophes
  const partRegex = /^[\p{L}']{2,}$/u;
  return parts.every(part => partRegex.test(part));
}

function validatePassword(password) {
  if (typeof password !== 'string') return false;
  if (password.length < 8) return false;
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  return hasLower && hasUpper && hasDigit && hasSpecial;
}

app.post('/api/auth', async (req, res) => {
  const { action, email, password, name, role, vehicle_type } = req.body;
  if (!action) {
    return res.status(400).json({ success: false, message: 'Action is required.' });
  }

  if (action === 'signup') {
    if (!name || !email || !password) {
      return res.json({ success: false, message: 'Name, email, and password are required.' });
    }
    if (!validateName(name)) {
      return res.json({ success: false, message: 'Please enter a valid real full name (only letters, spaces, hyphens, and apostrophes; at least first and last name, minimum 2 letters each).' });
    }
    if (!validatePassword(password)) {
      return res.json({ success: false, message: 'Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, one number, and one special character.' });
    }
    if (role === 'driver' && !vehicle_type) {
      return res.json({ success: false, message: 'Vehicle type is required for drivers.' });
    }

    try {
      const emailLower = email.toLowerCase();
      const existingUser = await usersCollection.findOne({ email: emailLower });
      if (existingUser) {
        return res.json({ success: false, message: 'Email already registered!' });
      }
      const hashedPassword = bcrypt.hashSync(password, 10);
      const user = {
        name,
        email: emailLower,
        password: hashedPassword,
        role: role || 'user',
        vehicle_type: role === 'driver' ? vehicle_type : undefined,
        status: role === 'driver' ? 'inactive' : undefined,
        created_at: new Date()
      };
      const result = await usersCollection.insertOne(user);
      user.id = result.insertedId.toString();
      delete user.password;
      return res.json({ success: true, user });
    } catch (error) {
      if (error.code === 11000) {
        return res.json({ success: false, message: 'Email already registered!' });
      }
      return res.json({ success: false, message: 'Registration failed: ' + error.message });
    }
  }

  if (action === 'login') {
    if (!email || !password) {
      return res.json({ success: false, message: 'Email and password are required.' });
    }
    try {
      const user = await usersCollection.findOne({ email: email.toLowerCase() });
      if (!user) {
        return res.json({ success: false, message: 'Invalid email or password!' });
      }
      const validPassword = bcrypt.compareSync(password, user.password);
      if (!validPassword) {
        return res.json({ success: false, message: 'Invalid email or password!' });
      }
      const safeUser = {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        vehicle_type: user.vehicle_type || '',
        driver_status: user.status || ''
      };
      return res.json({ success: true, user: safeUser });
    } catch (error) {
      return res.json({ success: false, message: 'Login failed: ' + error.message });
    }
  }

  if (action === 'forgot') {
    if (!email || !password) {
      return res.json({ success: false, message: 'Email and new password are required.' });
    }
    if (!validatePassword(password)) {
      return res.json({ success: false, message: 'New password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, one number, and one special character.' });
    }
    try {
      const hashedPassword = bcrypt.hashSync(password, 10);
      const result = await usersCollection.updateOne(
        { email: email.toLowerCase() },
        { $set: { password: hashedPassword } }
      );
      if (!result.matchedCount) {
        return res.json({ success: false, message: 'No account associated with that email address.' });
      }
      return res.json({ success: true });
    } catch (error) {
      return res.json({ success: false, message: 'Password reset failed: ' + error.message });
    }
  }

  if (action === 'logout') {
    return res.json({ success: true, message: 'Logged out successfully.' });
  }

  return res.json({ success: false, message: 'Invalid action.' });
});

app.get('/api/pickups', async (req, res) => {
  try {
    const bookings = await bookingsCollection.find().sort({ created_at: -1 }).toArray();
    const driverIds = bookings
      .filter((booking) => booking.assigned_driver_id)
      .map((booking) => toObjectId(booking.assigned_driver_id));
    const drivers = await usersCollection
      .find({ _id: { $in: driverIds } })
      .toArray();
    const driverMap = drivers.reduce((acc, driver) => {
      acc[driver._id.toString()] = driver.name;
      return acc;
    }, {});
    const payload = bookings.map((booking) => ({
      ...booking,
      id: booking._id.toString(),
      driver_name: booking.assigned_driver_id ? driverMap[booking.assigned_driver_id.toString()] || '' : '',
      created_at: booking.created_at ? booking.created_at.toISOString() : '',
      assigned_driver_id: booking.assigned_driver_id ? booking.assigned_driver_id.toString() : null
    }));
    return res.json(payload);
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
});

app.post('/api/pickups', async (req, res) => {
  const { action, id, status, name, phone, address, wasteType, vehicleType, date, latitude, longitude } = req.body;

  try {
    if (action === 'update_status') {
      if (!id || !status) {
        return res.json({ success: false, message: 'Booking ID and status are required.' });
      }
      const bookingId = toObjectId(id);
      if (!bookingId) {
        return res.json({ success: false, message: 'Invalid booking ID.' });
      }
      const booking = await bookingsCollection.findOne({ _id: bookingId });
      if (!booking) {
        return res.json({ success: false, message: 'Booking not found.' });
      }

      if (status === 'accepted' && !booking.assigned_driver_id) {
        const driver = await usersCollection.findOne(
          { role: 'driver', vehicle_type: booking.vehicle_type },
          { sort: { status: -1, _id: 1 } }
        );
        const updatePayload = { status };
        if (driver) {
          updatePayload.assigned_driver_id = driver._id;
        }
        await bookingsCollection.updateOne({ _id: bookingId }, { $set: updatePayload });
      } else {
        await bookingsCollection.updateOne({ _id: bookingId }, { $set: { status } });
      }
      return res.json({ success: true });
    }

    if (action === 'delete') {
      if (!id) {
        return res.json({ success: false, message: 'Booking ID is required.' });
      }
      const bookingId = toObjectId(id);
      await bookingsCollection.deleteOne({ _id: bookingId });
      return res.json({ success: true });
    }

    if (action === 'create') {
      if (!name || !phone || !address || !wasteType || !vehicleType || !date) {
        return res.json({ success: false, message: 'All booking fields are required.' });
      }
      const latitudeValue = parseFloat(latitude) || 0;
      const longitudeValue = parseFloat(longitude) || 0;
      if (!latitudeValue || !longitudeValue) {
        return res.json({ success: false, message: 'Valid latitude and longitude are required.' });
      }
      const booking = {
        user_id: null,
        name,
        phone,
        address,
        waste_type: wasteType,
        vehicle_type: vehicleType,
        booking_date: date,
        latitude: latitudeValue,
        longitude: longitudeValue,
        status: 'pending',
        created_at: new Date()
      };
      await bookingsCollection.insertOne(booking);
      return res.json({ success: true });
    }

    return res.json({ success: false, message: 'Invalid pickup action.' });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
});

app.get('/api/driver', async (req, res) => {
  const action = req.query.action;
  if (action !== 'get_bookings') {
    return res.json({ success: false, message: 'Invalid driver action.' });
  }

  const vehicleType = req.query.vehicle_type || '';
  const driverId = req.query.driver_id || '';
  const role = req.query.role || '';

  if (!driverId || role !== 'driver') {
    return res.json({ success: false, message: 'Unauthorized driver access' });
  }

  const driverObjectId = toObjectId(driverId);
  if (!driverObjectId) {
    return res.json({ success: false, message: 'Invalid driver ID' });
  }

  try {
    const driver = await usersCollection.findOne({ _id: driverObjectId, role: 'driver' });
    if (!driver) {
      return res.json({ success: false, message: 'Driver not found' });
    }

    const driverActive = driver.status === 'active';
    const occupied = await bookingsCollection.findOne({ assigned_driver_id: driverObjectId, status: 'accepted' }) !== null;

    let pending = [];
    if (driverActive && !occupied && vehicleType) {
      pending = await bookingsCollection
        .find({ status: 'pending', vehicle_type: vehicleType })
        .sort({ created_at: -1 })
        .toArray();
    }

    const accepted = await bookingsCollection
      .find({ assigned_driver_id: driverObjectId, status: 'accepted' })
      .sort({ created_at: -1 })
      .toArray();

    return res.json({
      driver_active: driverActive,
      vehicle_type: vehicleType,
      pending: pending.map((booking) => ({ ...booking, id: booking._id.toString() })),
      accepted: accepted.map((booking) => ({ ...booking, id: booking._id.toString() }))
    });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
});

app.post('/api/driver', async (req, res) => {
  const action = req.query.action;
  const { status, booking_id, driver_id, role } = req.body;

  if (!action) {
    return res.json({ success: false, message: 'Driver action is required.' });
  }

  if (!driver_id || role !== 'driver') {
    return res.json({ success: false, message: 'Unauthorized driver access' });
  }

  const driverObjectId = toObjectId(driver_id);
  if (!driverObjectId) {
    return res.json({ success: false, message: 'Invalid driver ID' });
  }

  const driver = await usersCollection.findOne({ _id: driverObjectId, role: 'driver' });
  if (!driver) {
    return res.json({ success: false, message: 'Driver record not found' });
  }

  try {
    if (action === 'toggle_status') {
      if (!status) {
        return res.json({ success: false, message: 'Status is required.' });
      }
      const result = await usersCollection.updateOne({ _id: driverObjectId }, { $set: { status } });
      return res.json({ success: result.modifiedCount > 0 });
    }

    if (action === 'accept_booking') {
      const bookingId = toObjectId(booking_id);
      if (!bookingId) {
        return res.json({ success: false, message: 'Invalid booking ID.' });
      }
      const booking = await bookingsCollection.findOne({ _id: bookingId });
      if (!booking) {
        return res.json({ success: false, message: 'Booking not found.' });
      }
      if (booking.status !== 'pending' || booking.assigned_driver_id) {
        return res.json({ success: false, message: 'Booking is no longer available.' });
      }
      const updateResult = await bookingsCollection.updateOne(
        { _id: bookingId, status: 'pending', assigned_driver_id: { $exists: false } },
        { $set: { assigned_driver_id: driverObjectId, status: 'accepted' } }
      );
      return res.json({ success: updateResult.modifiedCount > 0, message: updateResult.modifiedCount > 0 ? 'Booking accepted.' : 'Booking could not be accepted.' });
    }

    if (action === 'complete_booking') {
      const bookingId = toObjectId(booking_id);
      if (!bookingId) {
        return res.json({ success: false, message: 'Invalid booking ID.' });
      }
      const updateResult = await bookingsCollection.updateOne(
        { _id: bookingId, assigned_driver_id: driverObjectId, status: 'accepted' },
        { $set: { status: 'completed' } }
      );
      return res.json({ success: updateResult.modifiedCount > 0 });
    }

    return res.json({ success: false, message: 'Invalid driver action.' });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
});

app.get('/api/status', async (req, res) => {
  try {
    const ping = await db.command({ ping: 1 });
    return res.json({ success: true, mongo: ping, db: mongoDbName, organization: organizationName, storage: 'mongo' });
  } catch (err) {
    return res.json({ success: false, message: err.message || 'MongoDB ping failed.' });
  }
});

connectDb()
  .then(() => {
    app.listen(port, () => {
      console.log(`Server running at http://localhost:${port}`);
    });
  })
  .catch((err) => {
    console.error('Server startup aborted because MongoDB initialization failed:', err.message || err);
    process.exit(1);
  });
