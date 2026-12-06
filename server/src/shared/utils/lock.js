// Runs tasks with the same key one after another, so two requests can't both take the last free rider.
// In-memory: enough for a single API instance.
const queues = new Map()

export function withLock(key, task) {
    const run = (queues.get(key) ?? Promise.resolve()).then(task)
    const tail = run.catch(() => { })
    queues.set(key, tail)
    tail.then(() => queues.get(key) === tail && queues.delete(key))
    return run
}