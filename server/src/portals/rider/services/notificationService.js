import { JOB_EVENTS, jobEvents } from '../events/jobEvents.js';

// For now: just logs. Later: send push (FCM) / WhatsApp / SMS to the customer here.
// The payload already contains the customer + before/after photo URLs.
export const registerNotificationListeners = () => {
  jobEvents.on(JOB_EVENTS.COMPLETED, (payload) => {
    console.log(
      `[notify] Job ${payload.jobCode} done by ${payload.servicemanName} -> customer ${payload.customer?.name || 'n/a'}: ` +
        `${payload.beforePhotos.length} before / ${payload.afterPhotos.length} after photos, awaiting approval`
    );
  });
};
