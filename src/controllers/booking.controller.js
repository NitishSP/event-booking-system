const Event = require('../models/Event');
const Booking = require('../models/Booking');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const { addBookingConfirmationJob } = require('../queues/bookingQueue');

const createBooking = async (req, res) => {
  try {
    const { eventId, ticketsBooked } = req.body;

    const event = await Event.findById(eventId);
    if (!event) {
      return errorResponse(res, 'Event not found', 404);
    }

    if (event.availableTickets < ticketsBooked) {
      return errorResponse(
        res,
        `Not enough tickets available. Only ${event.availableTickets} tickets left.`,
        400
      );
    }

    const updatedEvent = await Event.findOneAndUpdate(
      { _id: eventId, availableTickets: { $gte: ticketsBooked } },
      { $inc: { availableTickets: -ticketsBooked } },
      { new: true }
    );

    if (!updatedEvent) {
      return errorResponse(res, 'Tickets no longer available. Please try again.', 400);
    }

    const totalPrice = ticketsBooked * event.price;

    const booking = await Booking.create({
      customer: req.user.id,
      event: eventId,
      ticketsBooked,
      totalPrice,
      status: 'confirmed',
    });

    await addBookingConfirmationJob({
      customerEmail: req.user.email,
      eventTitle: event.title,
      ticketsBooked,
      totalPrice,
    });

    return successResponse(res, 'Booking created successfully', booking, 201);
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

const getMyBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({ customer: req.user.id })
      .populate('event', 'title description date location price')
      .sort({ createdAt: -1 });
    return successResponse(res, 'Bookings retrieved successfully', bookings);
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

const cancelBooking = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return errorResponse(res, 'Booking not found', 404);
    }

    if (booking.customer.toString() !== req.user.id) {
      return errorResponse(res, 'Access denied. You can only cancel your own bookings.', 403);
    }

    if (booking.status === 'cancelled') {
      return errorResponse(res, 'Booking is already cancelled', 400);
    }

    booking.status = 'cancelled';
    await booking.save();

    await Event.findByIdAndUpdate(booking.event, {
      $inc: { availableTickets: booking.ticketsBooked },
    });

    return successResponse(res, 'Booking cancelled successfully', booking);
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

module.exports = { createBooking, getMyBookings, cancelBooking };
