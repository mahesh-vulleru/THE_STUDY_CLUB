import { Router } from 'express';
import { ROLES } from '../../constants/roles';
import { authenticate, authorize } from '../../middleware/authMiddleware';
import { validate } from '../../middleware/validate';
import * as studentController from './student.controller';
import * as studentOrdersController from './studentOrders.controller';
import {
  autoRenewSchema,
  bookingIdParamSchema,
  bookRequestIdParamSchema,
  createBookingSchema,
  createBookRequestSchema,
  createInviteSchema,
  createLostFoundSchema,
  createNoteSchema,
  createReviewSchema,
  createSubscriptionSchema,
  createTicketSchema,
  createWaitlistSchema,
  eventIdParamSchema,
  extendBookingSchema,
  lockerIdParamSchema,
  logPomodoroSchema,
  lostFoundIdParamSchema,
  noteIdParamSchema,
  notificationIdParamSchema,
  paymentIdParamSchema,
  rescheduleBookingSchema,
  reserveLockerSchema,
  respondInviteSchema,
  reviewIdParamSchema,
  seatAvailabilitySchema,
  seatIdParamSchema,
  ticketIdParamSchema,
  updateGoalsSchema,
  updatePreferencesSchema,
  waitlistIdParamSchema,
} from './student.validator';

const router = Router();

router.use(
  authenticate,
  authorize(ROLES.STUDENT, ROLES.STAFF, ROLES.MANAGER, ROLES.ADMIN, ROLES.SUPER_ADMIN)
);

router.get('/overview', studentController.getOverview);

router.get('/membership', studentController.getMembership);
router.get('/subscriptions', studentController.getSubscriptions);
router.post('/subscriptions', validate(createSubscriptionSchema), studentController.createSubscription);

router.get('/spaces', studentController.getSpaces);
router.get('/seats/availability', validate(seatAvailabilitySchema), studentController.getSeatAvailability);
router.get('/bookings', studentController.getBookings);
router.post('/bookings', validate(createBookingSchema), studentController.createBooking);
router.patch('/bookings/:id', validate(rescheduleBookingSchema), studentController.rescheduleBooking);
router.patch('/bookings/:id/extend', validate(extendBookingSchema), studentController.extendBooking);
router.delete('/bookings/:id', validate(bookingIdParamSchema), studentController.cancelBooking);

router.get('/payments', studentController.getPayments);
router.get('/payments/export', studentController.exportPayments);
router.get('/receipts/:id', validate(paymentIdParamSchema), studentController.getReceipt);

router.get('/attendance', studentController.getAttendance);
router.get('/notifications', studentController.getNotifications);
router.patch('/notifications/read-all', studentController.markAllNotificationsRead);
router.patch('/notifications/:id/read', validate(notificationIdParamSchema), studentController.markNotificationRead);

router.get('/events', studentController.getEvents);
router.post('/events/:id/rsvp', validate(eventIdParamSchema), studentController.rsvpEvent);
router.delete('/events/:id/rsvp', validate(eventIdParamSchema), studentController.cancelEventRsvp);

router.get('/pass', studentController.getDigitalPass);

router.get('/favorites/seats', studentController.getFavoriteSeats);
router.post('/favorites/seats/:seatId', validate(seatIdParamSchema), studentController.addFavoriteSeat);
router.delete('/favorites/seats/:seatId', validate(seatIdParamSchema), studentController.removeFavoriteSeat);

router.get('/waitlist', studentController.getWaitlist);
router.post('/waitlist', validate(createWaitlistSchema), studentController.joinWaitlist);
router.delete('/waitlist/:id', validate(waitlistIdParamSchema), studentController.leaveWaitlist);

router.get('/insights', studentController.getStudyInsights);

router.get('/reviews', studentController.getReviews);
router.post('/reviews', validate(createReviewSchema), studentController.createReview);
router.delete('/reviews/:id', validate(reviewIdParamSchema), studentController.deleteReview);

router.get('/tickets', studentController.getTickets);
router.post('/tickets', validate(createTicketSchema), studentController.createTicket);
router.patch('/tickets/:id/close', validate(ticketIdParamSchema), studentController.closeTicket);

router.patch('/subscriptions/:id/auto-renew', validate(autoRenewSchema), studentController.toggleAutoRenew);
router.get('/preferences', studentController.getPreferences);
router.patch('/preferences', validate(updatePreferencesSchema), studentController.updatePreferences);

router.get('/referral', studentController.getReferral);

router.get('/goals', studentController.getGoals);
router.patch('/goals', validate(updateGoalsSchema), studentController.updateGoals);
router.post('/pomodoro', validate(logPomodoroSchema), studentController.logPomodoro);

router.get('/lockers', studentController.getLockers);
router.post('/lockers', validate(reserveLockerSchema), studentController.reserveLocker);
router.delete('/lockers/:id', validate(lockerIdParamSchema), studentController.cancelLocker);

router.get('/invites', studentController.getInvites);
router.post('/bookings/:id/invite', validate(createInviteSchema), studentController.inviteBuddy);
router.patch('/invites/:id/respond', validate(respondInviteSchema), studentController.respondInvite);

router.get('/orders/my', studentOrdersController.getMyOrders);
router.post('/orders', studentOrdersController.placeStudentOrder);
router.get('/orders/:id', studentOrdersController.getMyOrderById);
router.get('/lost-found', studentController.getLostFound);
router.post('/lost-found', validate(createLostFoundSchema), studentController.createLostFound);
router.patch('/lost-found/:id/resolve', validate(lostFoundIdParamSchema), studentController.resolveLostFound);

router.get('/library/requests', studentController.getBookRequests);
router.post('/library/requests', validate(createBookRequestSchema), studentController.createBookRequest);
router.delete('/library/requests/:id', validate(bookRequestIdParamSchema), studentController.cancelBookRequest);

router.get('/achievements', studentController.getAchievements);
router.get('/account/activity', studentController.getAccountActivity);

router.get('/notes', studentController.getNotes);
router.post('/notes', validate(createNoteSchema), studentController.createNote);
router.patch('/notes/:id/toggle', validate(noteIdParamSchema), studentController.toggleNote);
router.delete('/notes/:id', validate(noteIdParamSchema), studentController.deleteNote);

export default router;
