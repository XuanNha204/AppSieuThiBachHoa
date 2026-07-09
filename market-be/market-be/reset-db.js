const mongoose = require('mongoose');
require('dotenv').config();

async function resetDatabase() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB');

        // Drop the entire database
        await mongoose.connection.db.dropDatabase();
        console.log('Database dropped successfully');

        // Close connection
        await mongoose.connection.close();
        console.log('Connection closed');
    } catch (error) {
        console.error('Error resetting database:', error);
    }
}

resetDatabase();