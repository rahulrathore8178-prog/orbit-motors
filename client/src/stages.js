// Mirror of server/src/shared/stages.js. The server decides the stage; the UI only chooses how to show it.
export const STAGE_FLOW = [
    ['booked', 'Booked'],
    ['assigned', 'Rider assigned'],
    ['ongoing', 'In progress'],
    ['awaiting_approval', 'Awaiting approval'],
    ['completed', 'Completed'],
]

export const STAGE_LABEL = { ...Object.fromEntries(STAGE_FLOW), cancelled: 'Cancelled' }

export const STAGE_STYLE = {
    booked: 'bg-amber-400/15 text-amber-300',
    assigned: 'bg-sky-400/15 text-sky-300',
    ongoing: 'bg-indigo-400/15 text-indigo-300',
    awaiting_approval: 'bg-violet-400/15 text-violet-300',
    completed: 'bg-emerald-400/15 text-emerald-300',
    cancelled: 'bg-red-400/15 text-red-300',
}

export const formatWhen = (iso) =>
    iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''