const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const connectDB = async () => {
  try {
    let mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/foodback-ai';
    
    // Check if we are pointing to localhost and need to spin up an in-memory database
    if (mongoUri.includes('localhost') || mongoUri.includes('127.0.0.1')) {
      console.log('Detected localhost MongoDB URI. Testing if a local MongoDB server is running...');
      try {
        // Try connecting to the default local MongoDB first (with short timeout)
        const conn = await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 2000 });
        console.log(`MongoDB Connected (Local instance): ${conn.connection.host}`);
        return;
      } catch (err) {
        console.log('Local MongoDB server is not running. Starting in-memory MongoDB server...');
        const mongoServer = await MongoMemoryServer.create();
        mongoUri = mongoServer.getUri();
        // Save reference to global to keep it alive
        global.__MONGO_MEMORY_SERVER__ = mongoServer;
      }
    }

    const conn = await mongoose.connect(mongoUri);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
