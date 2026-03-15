const { Queue } = require('bullmq');
const redisConnection = require('../config/redis');

const notificationQueue = new Queue('event-notification', {
  connection: redisConnection,
});

const addEventNotificationJob = async (data) => {
  await notificationQueue.add('send-event-update-notification', data);
};

module.exports = { notificationQueue, addEventNotificationJob };
