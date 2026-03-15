const router = require('express').Router();
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const auth = require('../middleware/auth');
const { requireOrganizer } = require('../middleware/roleGuard');
const {
  getAllEvents,
  getEventById,
  createEvent,
  updateEvent,
  deleteEvent,
} = require('../controllers/event.controller');

router.get('/', getAllEvents);

router.get('/:id', getEventById);

router.post(
  '/',
  auth,
  requireOrganizer,
  [
    body('title').notEmpty().withMessage('Title is required'),
    body('description').notEmpty().withMessage('Description is required'),
    body('location').notEmpty().withMessage('Location is required'),
    body('date')
      .isISO8601()
      .withMessage('Valid date is required')
      .custom((value) => {
        if (new Date(value) <= new Date()) {
          throw new Error('Event date must be in the future');
        }
        return true;
      }),
    body('totalTickets')
      .isInt({ min: 1 })
      .withMessage('Total tickets must be an integer >= 1'),
    body('price')
      .isFloat({ min: 0 })
      .withMessage('Price must be a number >= 0'),
  ],
  validate,
  createEvent
);

router.put(
  '/:id',
  auth,
  requireOrganizer,
  updateEvent
);

router.delete(
  '/:id',
  auth,
  requireOrganizer,
  deleteEvent
);

module.exports = router;
