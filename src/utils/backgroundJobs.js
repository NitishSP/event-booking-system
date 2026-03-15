/**
 * Simple async background job processing.
 * Simulates background tasks using setImmediate to run outside the request cycle.
 * In production, this could be swapped for BullMQ, RabbitMQ, etc.
 */

const sendBookingConfirmation = ({ customerEmail, eventTitle, ticketsBooked, totalPrice }) => {
  setImmediate(() => {
    console.log(
      `[EMAIL] Booking confirmation sent to ${customerEmail} for event "${eventTitle}" | Tickets: ${ticketsBooked} | Total: $${totalPrice}`
    );
  });
};

const sendEventUpdateNotification = ({ eventTitle, customers }) => {
  setImmediate(() => {
    for (const customer of customers) {
      console.log(
        `[NOTIFY] ${customer.name} (${customer.email}) notified about updates to event "${eventTitle}"`
      );
    }
  });
};

module.exports = { sendBookingConfirmation, sendEventUpdateNotification };
