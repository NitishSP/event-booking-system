const { Worker } = require('bullmq');
const redisConnection = require('../../config/redis');

const bookingWorker = new Worker(
  'booking-confirmation',
  async (job) => {
    console.log(
      `📧 [EMAIL] Booking confirmation sent to ${job.data.customerEmail} for event "${job.data.eventTitle}" | Tickets: ${job.data.ticketsBooked} | Total: $${job.data.totalPrice}`
    );
  },
  {
    connection: redisConnection,
    concurrency: 5,
  }
);

bookingWorker.on('completed', (job) => {
  console.log(`Booking confirmation job ${job.id} completed`);
});

bookingWorker.on('failed', (job, err) => {
  console.error(`Booking confirmation job ${job.id} failed: ${err.message}`);
});

module.exports = bookingWorker;
