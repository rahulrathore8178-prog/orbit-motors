// Mirror of server/src/shared/stages.js. The server decides the stage; the UI only chooses how to show it.
export const STAGE_FLOW = [
    ['booked', 'Booked'],
    ['assigned', 'Rider assigned'],
    ['ongoing', 'In progress'],
    ['awaiting_approval', 'Approval'],
    ['awaiting_payment', 'Payment'],
    ['completed', 'Completed'],
]

export const STAGE_LABEL = {
    ...Object.fromEntries(STAGE_FLOW),
    awaiting_approval: 'Awaiting approval',
    awaiting_payment: 'Payment pending',
    awaiting_cash: 'Confirming cash',
    cancelled: 'Cancelled',
}

export const STAGE_STYLE = {
    booked: 'bg-amber-400/15 text-amber-300',
    assigned: 'bg-sky-400/15 text-sky-300',
    ongoing: 'bg-indigo-400/15 text-indigo-300',
    awaiting_approval: 'bg-violet-400/15 text-violet-300',
    awaiting_payment: 'bg-amber-400/15 text-amber-300',
    awaiting_cash: 'bg-teal-400/15 text-teal-300',
    completed: 'bg-emerald-400/15 text-emerald-300',
    cancelled: 'bg-red-400/15 text-red-300',
}

export const formatWhen = (iso) =>
    iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''