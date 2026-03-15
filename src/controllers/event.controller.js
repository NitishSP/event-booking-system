const Event = require('../models/Event');
const Booking = require('../models/Booking');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const { sendEventUpdateNotification } = require('../utils/backgroundJobs');

const getAllEvents = async (req, res) => {
  try {
    const events = await Event.find().sort({ date: 1 }).populate('organizer', 'name email');
    return successResponse(res, 'Events retrieved successfully', events);
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

const getEventById = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id).populate('organizer', 'name email');
    if (!event) {
      return errorResponse(res, 'Event not found', 404);
    }
    return successResponse(res, 'Event retrieved successfully', event);
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

const createEvent = async (req, res) => {
  try {
    const { title, description, date, location, totalTickets, price } = req.body;

    const event = await Event.create({
      title,
      description,
      date,
      location,
      totalTickets,
      availableTickets: totalTickets,
      price,
      organizer: req.user.id,
    });

    return successResponse(res, 'Event created successfully', event, 201);
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

const updateEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return errorResponse(res, 'Event not found', 404);
    }

    if (event.organizer.toString() !== req.user.id) {
      return errorResponse(res, 'Access denied. You can only update your own events.', 403);
    }

    const updatedEvent = await Event.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    const confirmedBookings = await Booking.find({
      event: req.params.id,
      status: 'confirmed',
    }).populate('customer', 'name email');

    if (confirmedBookings.length > 0) {
      const customers = confirmedBookings.map((b) => ({
        name: b.customer.name,
        email: b.customer.email,
      }));

      sendEventUpdateNotification({
        eventTitle: updatedEvent.title,
        customers,
      });
    }

    return successResponse(res, 'Event updated successfully', updatedEvent);
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

const deleteEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return errorResponse(res, 'Event not found', 404);
    }

    if (event.organizer.toString() !== req.user.id) {
      return errorResponse(res, 'Access denied. You can only delete your own events.', 403);
    }

    await Booking.updateMany(
      { event: req.params.id, status: 'confirmed' },
      { status: 'cancelled' }
    );

    await Event.findByIdAndDelete(req.params.id);

    return successResponse(res, 'Event and associated bookings deleted successfully');
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

module.exports = { getAllEvents, getEventById, createEvent, updateEvent, deleteEvent };
