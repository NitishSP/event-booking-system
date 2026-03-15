const { errorResponse } = require('../utils/apiResponse');

const requireOrganizer = (req, res, next) => {
  if (req.user.role !== 'organizer') {
    return errorResponse(res, 'Access denied', 403);
  }
  next();
};

const requireCustomer = (req, res, next) => {
  if (req.user.role !== 'customer') {
    return errorResponse(res, 'Access denied', 403);
  }
  next();
};

module.exports = { requireOrganizer, requireCustomer };
