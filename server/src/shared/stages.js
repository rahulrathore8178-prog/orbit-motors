// The ONE definition of a service's lifecycle. Server and (a mirror in) the client read from this.
//
//   booked -> assigned -> ongoing -> awaiting_approval -> completed
//   awaiting_approval -> ongoing   (customer asks for rework)
//   booked | assigned  -> cancelled
//
// Who moves it:  admin assigns | rider starts (needs 4 before photos) | rider submits (needs 4 after photos)
//                | customer approves (the ONLY way to completed, besides an admin force-complete with a reason).

export const STAGES = Object.freeze({
    BOOKED: 'booked',
    ASSIGNED: 'assigned',
    ONGOING: 'ongoing',
    AWAITING_APPROVAL: 'awaiting_approval',
    COMPLETED: 'completed',
    CANCELLED: 'cancelled',
})

export const STAGE_LIST = Object.values(STAGES)

export const STAGE_TRANSITIONS = Object.freeze({
    booked: ['assigned', 'cancelled'],
    assigned: ['assigned', 'ongoing', 'cancelled'], // assigned -> assigned is a reassignment
    ongoing: ['awaiting_approval'],
    awaiting_approval: ['completed', 'ongoing'],
    completed: [],
    cancelled: [],
})

// Stages a booking may be cancelled from. Once the rider starts, it can no longer be cancelled.
export const CANCELLABLE_STAGES = Object.freeze(['booked', 'assigned'])

// Stages the admin can still (re)assign a rider in.
export const ASSIGNABLE_STAGES = Object.freeze(['booked', 'assigned'])

// Keep the older booking.status and the rider's job.status in step with the stage.
export const BOOKING_STATUS_FOR = Object.freeze({ assigned: 'confirmed', completed: 'completed', cancelled: 'cancelled' })
export const JOB_STATUS_FOR = Object.freeze({
    ongoing: 'inProgress',
    awaiting_approval: 'awaitingApproval',
    completed: 'approved',
})

export const stagesThatCanMoveTo = (to) => STAGE_LIST.filter((s) => STAGE_TRANSITIONS[s].includes(to))