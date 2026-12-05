const mongoose = require('mongoose');
const { mongoUri } = require('./env');

mongoose.set('strictQuery', true);

module.exports = async function connectDB() {
  await mongoose.connect(mongoUri);
  console.log('MongoDB connected');
};
