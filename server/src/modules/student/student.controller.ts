import { NextFunction, Response } from 'express';
import { AuthRequest } from '../../middleware/authMiddleware';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import * as studentService from './student.service';

export const getOverview = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const overview = await studentService.getStudentOverview(req.user.id);
    return sendSuccess(res, 200, 'Student overview fetched successfully.', overview);
  } catch (err) {
    next(err);
  }
};

export const getMembership = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const data = await studentService.getMembershipAndPlans(req.user.id);
    return sendSuccess(res, 200, 'Membership details fetched successfully.', data);
  } catch (err) {
    next(err);
  }
};

export const getSubscriptions = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const subscriptions = await studentService.getStudentSubscriptions(req.user.id);
    return sendSuccess(res, 200, 'Subscription history fetched successfully.', { subscriptions });
  } catch (err) {
    next(err);
  }
};

export const createSubscription = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const result = await studentService.createSubscriptionRequest(req.user.id, {
      membershipId: req.body.membershipId,
      billingCycle: req.body.billingCycle,
      method: req.body.method,
      autoRenew: req.body.autoRenew,
      promoCode: req.body.promoCode,
    });
    return sendSuccess(
      res,
      201,
      'Subscription initiated. Payment is pending confirmation.',
      result
    );
  } catch (err) {
    next(err);
  }
};

export const getSpaces = async (_req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const spaces = await studentService.getStudentSpaces();
    return sendSuccess(res, 200, 'Spaces fetched successfully.', { spaces });
  } catch (err) {
    next(err);
  }
};

export const getSeatAvailability = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = await studentService.getSeatAvailability(
      String(req.query.spaceId),
      String(req.query.startTime),
      String(req.query.endTime)
    );
    return sendSuccess(res, 200, 'Seat availability fetched successfully.', data);
  } catch (err) {
    next(err);
  }
};

export const createBooking = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const booking = await studentService.createStudentBooking(req.user.id, {
      spaceId: req.body.spaceId,
      seatId: req.body.seatId,
      startTime: req.body.startTime,
      endTime: req.body.endTime,
      notes: req.body.notes,
    });
    return sendSuccess(res, 201, 'Booking confirmed successfully.', { booking });
  } catch (err) {
    next(err);
  }
};

export const getBookings = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const scope = typeof req.query.scope === 'string' ? req.query.scope : undefined;
    const bookings = await studentService.getStudentBookings(req.user.id, scope);
    return sendSuccess(res, 200, 'Bookings fetched successfully.', { bookings });
  } catch (err) {
    next(err);
  }
};

export const rescheduleBooking = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const booking = await studentService.rescheduleStudentBooking(req.user.id, req.params.id, {
      startTime: req.body.startTime,
      endTime: req.body.endTime,
      notes: req.body.notes,
    });
    return sendSuccess(res, 200, 'Booking rescheduled successfully.', { booking });
  } catch (err) {
    next(err);
  }
};

export const cancelBooking = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const booking = await studentService.cancelStudentBooking(req.user.id, req.params.id);
    return sendSuccess(res, 200, 'Booking cancelled successfully.', { booking });
  } catch (err) {
    next(err);
  }
};

export const getPayments = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const payments = await studentService.getStudentPayments(req.user.id);
    return sendSuccess(res, 200, 'Payments fetched successfully.', { payments });
  } catch (err) {
    next(err);
  }
};

export const getReceipt = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const receipt = await studentService.getStudentReceipt(req.user.id, req.params.id);
    if (req.query.format === 'text') {
      const lines = [
        `${receipt.organization} - PAYMENT RECEIPT`,
        `Receipt No: ${receipt.receiptNumber}`,
        `Issued At: ${receipt.issuedAt}`,
        `Item: ${receipt.payment.item}`,
        `Amount: ${receipt.payment.currency} ${receipt.payment.amount}`,
        `Method: ${receipt.payment.method}`,
        `Status: ${receipt.payment.status}`,
        `Reference: ${receipt.payment.transactionRef || 'N/A'}`,
      ];
      if (receipt.supportNote) lines.push(`Note: ${receipt.supportNote}`);
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${receipt.receiptNumber}.txt"`
      );
      return res.status(200).send(lines.join('\n'));
    }
    return sendSuccess(res, 200, 'Receipt fetched successfully.', { receipt });
  } catch (err) {
    next(err);
  }
};

export const getAttendance = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const attendance = await studentService.getStudentAttendance(req.user.id);
    return sendSuccess(res, 200, 'Attendance history fetched successfully.', attendance);
  } catch (err) {
    next(err);
  }
};

export const getNotifications = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const data = await studentService.getStudentNotifications(req.user.id);
    return sendSuccess(res, 200, 'Notifications fetched successfully.', data);
  } catch (err) {
    next(err);
  }
};

export const markNotificationRead = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const notification = await studentService.markNotificationRead(req.user.id, req.params.id);
    return sendSuccess(res, 200, 'Notification marked as read.', { notification });
  } catch (err) {
    next(err);
  }
};

export const markAllNotificationsRead = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const result = await studentService.markAllNotificationsRead(req.user.id);
    return sendSuccess(res, 200, 'All notifications marked as read.', result);
  } catch (err) {
    next(err);
  }
};

export const getEvents = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const events = await studentService.getStudentEvents(req.user.id);
    return sendSuccess(res, 200, 'Events fetched successfully.', { events });
  } catch (err) {
    next(err);
  }
};

export const rsvpEvent = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const rsvp = await studentService.rsvpStudentEvent(req.user.id, req.params.id);
    return sendSuccess(res, 201, 'RSVP confirmed successfully.', { rsvp });
  } catch (err) {
    next(err);
  }
};

export const cancelEventRsvp = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const rsvp = await studentService.cancelStudentEventRsvp(req.user.id, req.params.id);
    return sendSuccess(res, 200, 'RSVP cancelled successfully.', { rsvp });
  } catch (err) {
    next(err);
  }
};

export const getDigitalPass = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const pass = await studentService.getStudentDigitalPass(req.user.id);
    return sendSuccess(res, 200, 'Digital pass generated successfully.', { pass });
  } catch (err) {
    next(err);
  }
};

export const getFavoriteSeats = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const favorites = await studentService.getFavoriteSeats(req.user.id);
    return sendSuccess(res, 200, 'Favorite seats fetched successfully.', { favorites });
  } catch (err) {
    next(err);
  }
};

export const addFavoriteSeat = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const favorite = await studentService.addFavoriteSeat(req.user.id, req.params.seatId);
    return sendSuccess(res, 201, 'Seat saved to favorites.', { favorite });
  } catch (err) {
    next(err);
  }
};

export const removeFavoriteSeat = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const result = await studentService.removeFavoriteSeat(req.user.id, req.params.seatId);
    return sendSuccess(res, 200, 'Seat removed from favorites.', result);
  } catch (err) {
    next(err);
  }
};

export const getWaitlist = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const entries = await studentService.getWaitlist(req.user.id);
    return sendSuccess(res, 200, 'Waitlist fetched successfully.', { entries });
  } catch (err) {
    next(err);
  }
};

export const joinWaitlist = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const entry = await studentService.joinWaitlist(req.user.id, {
      spaceId: req.body.spaceId,
      startTime: req.body.startTime,
      endTime: req.body.endTime,
    });
    return sendSuccess(res, 201, 'Added to waitlist. We will notify you if a seat opens.', { entry });
  } catch (err) {
    next(err);
  }
};

export const leaveWaitlist = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const entry = await studentService.leaveWaitlist(req.user.id, req.params.id);
    return sendSuccess(res, 200, 'Removed from waitlist.', { entry });
  } catch (err) {
    next(err);
  }
};

export const getStudyInsights = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const insights = await studentService.getStudyInsights(req.user.id);
    return sendSuccess(res, 200, 'Study insights fetched successfully.', { insights });
  } catch (err) {
    next(err);
  }
};

export const getReviews = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const reviews = await studentService.getStudentReviews(req.user.id);
    return sendSuccess(res, 200, 'Reviews fetched successfully.', { reviews });
  } catch (err) {
    next(err);
  }
};

export const createReview = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const review = await studentService.createStudentReview(req.user.id, {
      spaceId: req.body.spaceId,
      rating: req.body.rating,
      comment: req.body.comment,
    });
    return sendSuccess(res, 201, 'Thank you! Your feedback has been submitted.', { review });
  } catch (err) {
    next(err);
  }
};

export const deleteReview = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const result = await studentService.deleteStudentReview(req.user.id, req.params.id);
    return sendSuccess(res, 200, 'Review deleted.', result);
  } catch (err) {
    next(err);
  }
};

export const getTickets = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const tickets = await studentService.getSupportTickets(req.user.id);
    return sendSuccess(res, 200, 'Support tickets fetched successfully.', { tickets });
  } catch (err) {
    next(err);
  }
};

export const createTicket = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const ticket = await studentService.createSupportTicket(req.user.id, {
      category: req.body.category,
      subject: req.body.subject,
      message: req.body.message,
      paymentRef: req.body.paymentRef,
    });
    return sendSuccess(res, 201, 'Support ticket created.', { ticket });
  } catch (err) {
    next(err);
  }
};

export const closeTicket = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const ticket = await studentService.closeSupportTicket(req.user.id, req.params.id);
    return sendSuccess(res, 200, 'Support ticket closed.', { ticket });
  } catch (err) {
    next(err);
  }
};

export const toggleAutoRenew = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const subscription = await studentService.toggleSubscriptionAutoRenew(
      req.user.id,
      req.params.id,
      Boolean(req.body.autoRenew)
    );
    return sendSuccess(res, 200, 'Auto-renew preference updated.', { subscription });
  } catch (err) {
    next(err);
  }
};

export const getPreferences = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const preferences = await studentService.getStudentPreferences(req.user.id);
    return sendSuccess(res, 200, 'Preferences fetched successfully.', { preferences });
  } catch (err) {
    next(err);
  }
};

export const updatePreferences = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const preferences = await studentService.updateStudentPreferences(req.user.id, req.body);
    return sendSuccess(res, 200, 'Preferences saved successfully.', { preferences });
  } catch (err) {
    next(err);
  }
};

export const getReferral = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const referral = await studentService.getStudentReferral(req.user.id);
    return sendSuccess(res, 200, 'Referral code fetched.', { referral });
  } catch (err) {
    next(err);
  }
};

export const exportPayments = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const csv = await studentService.exportStudentPaymentsCsv(req.user.id);
    const filename = `the-study-club-payments-${new Date().toISOString().slice(0, 10)}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
};

export const getGoals = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const goals = await studentService.getStudyGoalsProgress(req.user.id);
    return sendSuccess(res, 200, 'Study goals fetched successfully.', { goals });
  } catch (err) {
    next(err);
  }
};

export const updateGoals = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const goals = await studentService.updateStudyGoals(req.user.id, req.body);
    return sendSuccess(res, 200, 'Study goals updated.', { goals });
  } catch (err) {
    next(err);
  }
};

export const logPomodoro = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const goals = await studentService.logPomodoroSession(req.user.id, {
      label: req.body.label,
      durationMinutes: req.body.durationMinutes,
    });
    return sendSuccess(res, 201, 'Focus session logged!', { goals });
  } catch (err) {
    next(err);
  }
};

export const getLockers = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const data = await studentService.getLockersOverview(req.user.id);
    return sendSuccess(res, 200, 'Lockers fetched successfully.', data);
  } catch (err) {
    next(err);
  }
};

export const reserveLocker = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const reservation = await studentService.reserveLocker(
      req.user.id,
      req.body.lockerCode,
      req.body.days
    );
    return sendSuccess(res, 201, 'Locker reserved successfully.', { reservation });
  } catch (err) {
    next(err);
  }
};

export const cancelLocker = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const reservation = await studentService.cancelLockerReservation(req.user.id, req.params.id);
    return sendSuccess(res, 200, 'Locker reservation released.', { reservation });
  } catch (err) {
    next(err);
  }
};

export const inviteBuddy = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const invite = await studentService.inviteBuddyToBooking(
      req.user.id,
      req.params.id,
      req.body.email
    );
    return sendSuccess(res, 201, 'Study buddy invite sent!', { invite });
  } catch (err) {
    next(err);
  }
};

export const getInvites = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const data = await studentService.getMyBookingInvites(req.user.id);
    return sendSuccess(res, 200, 'Booking invites fetched.', data);
  } catch (err) {
    next(err);
  }
};

export const respondInvite = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const invite = await studentService.respondToBookingInvite(
      req.user.id,
      req.params.id,
      req.body.status
    );
    return sendSuccess(res, 200, `Invite ${invite.status.toLowerCase()}.`, { invite });
  } catch (err) {
    next(err);
  }
};

export const getLostFound = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const items = await studentService.getLostFoundItems(req.user.id);
    return sendSuccess(res, 200, 'Lost & found board fetched.', { items });
  } catch (err) {
    next(err);
  }
};

export const createLostFound = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const item = await studentService.createLostFoundItem(req.user.id, req.body);
    return sendSuccess(res, 201, 'Report posted to Lost & Found board.', { item });
  } catch (err) {
    next(err);
  }
};

export const resolveLostFound = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const item = await studentService.resolveLostFoundItem(req.user.id, req.params.id);
    return sendSuccess(res, 200, 'Item marked resolved.', { item });
  } catch (err) {
    next(err);
  }
};

export const getBookRequests = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const requests = await studentService.getStudentBookRequests(req.user.id);
    return sendSuccess(res, 200, 'Book requests fetched.', { requests });
  } catch (err) {
    next(err);
  }
};

export const createBookRequest = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const request = await studentService.createStudentBookRequest(req.user.id, req.body);
    return sendSuccess(res, 201, 'Book request submitted.', { request });
  } catch (err) {
    next(err);
  }
};

export const cancelBookRequest = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const request = await studentService.cancelStudentBookRequest(req.user.id, req.params.id);
    return sendSuccess(res, 200, 'Book request cancelled.', { request });
  } catch (err) {
    next(err);
  }
};

export const getAchievements = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const data = await studentService.getStudentAchievements(req.user.id);
    return sendSuccess(res, 200, 'Achievements fetched successfully.', data);
  } catch (err) {
    next(err);
  }
};

export const getAccountActivity = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const activity = await studentService.getStudentAccountActivity(req.user.id);
    return sendSuccess(res, 200, 'Account activity fetched.', { activity });
  } catch (err) {
    next(err);
  }
};

export const getNotes = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const notes = await studentService.getStudentNotes(req.user.id);
    return sendSuccess(res, 200, 'Notes fetched.', { notes });
  } catch (err) {
    next(err);
  }
};

export const createNote = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const note = await studentService.createStudentNote(req.user.id, req.body.text);
    return sendSuccess(res, 201, 'Note added.', { note });
  } catch (err) {
    next(err);
  }
};

export const toggleNote = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const note = await studentService.toggleStudentNote(req.user.id, req.params.id);
    return sendSuccess(res, 200, 'Note updated.', { note });
  } catch (err) {
    next(err);
  }
};

export const deleteNote = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const result = await studentService.deleteStudentNote(req.user.id, req.params.id);
    return sendSuccess(res, 200, 'Note deleted.', result);
  } catch (err) {
    next(err);
  }
};

export const extendBooking = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) return next(new AppError('Authentication required.', 401));
    const booking = await studentService.extendStudentBooking(
      req.user.id,
      req.params.id,
      req.body.extraHours ?? 1
    );
    return sendSuccess(res, 200, 'Booking extended successfully.', { booking });
  } catch (err) {
    next(err);
  }
};
