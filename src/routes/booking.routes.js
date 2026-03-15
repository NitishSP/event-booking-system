const router = require('express').Router();
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const auth = require('../middleware/auth');
const { requireCustomer } = require('../middleware/roleGuard');
const {
  createBooking,
  getMyBookings,
  cancelBooking,
} = require('../controllers/booking.controller');

// GET /my must come BEFORE /:id to avoid route conflict
router.get('/my', auth, requireCustomer, getMyBookings);

router.post(
  '/',
  auth,
  requireCustomer,
  [
    body('eventId').notEmpty().withMessage('Event ID is required'),
    body('ticketsBooked')
      .isInt({ min: 1 })
      .withMessage('Tickets booked must be an integer >= 1'),
  ],
  validate,
  createBooking
);

router.patch('/:id/cancel', auth, requireCustomer, cancelBooking);

module.exports = router;
