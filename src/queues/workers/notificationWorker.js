const { Worker } = require('bullmq');
const redisConnection = require('../../config/redis');

const notificationWorker = new Worker(
  'event-notification',
  async (job) => {
    const { eventTitle, customers } = job.data;
    for (const customer of customers) {
      console.log(
        `🔔 [NOTIFY] ${customer.name} (${customer.email}) notified about updates to event "${eventTitle}"`
      );
    }
  },
  {
    connection: redisConnection,
    concurrency: 5,
  }
);

notificationWorker.on('completed', (job) => {
  console.log(`Event notification job ${job.id} completed`);
});

notificationWorker.on('failed', (job, err) => {
  console.error(`Event notification job ${job.id} failed: ${err.message}`);
});

module.exports = notificationWorker;
