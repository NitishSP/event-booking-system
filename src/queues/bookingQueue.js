const { Queue } = require('bullmq');
const redisConnection = require('../config/redis');

const bookingQueue = new Queue('booking-confirmation', {
  connection: redisConnection,
});

const addBookingConfirmationJob = async (data) => {
  await bookingQueue.add('send-booking-confirmation', data);
};

module.exports = { bookingQueue, addBookingConfirmationJob };
