import { EventEmitter } from 'events';

// Tiny internal event bus. The serviceman portal emits, the customer portal
// (or notification service) listens - the two never import each other.
export const jobEvents = new EventEmitter();
export const JOB_EVENTS = Object.freeze({ STARTED: 'job.started', COMPLETED: 'job.completed' });
