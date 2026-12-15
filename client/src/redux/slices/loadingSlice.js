import { createSlice } from '@reduxjs/toolkit'

// One counter for "something the whole screen is waiting on". Several loads can overlap (auth, catalog, bookings...);
// the loader stays up until every one of them has finished, so it never flickers between phases.
const loadingSlice = createSlice({
    name: 'loading',
    initialState: { pending: 0, label: '' },
    reducers: {
        startLoading(state, action) {
            state.pending += 1
            if (action.payload) state.label = action.payload
        },
        stopLoading(state) {
            state.pending = Math.max(0, state.pending - 1)
            if (state.pending === 0) state.label = ''
        },
    },
})

export const { startLoading, stopLoading } = loadingSlice.actions
export const selectLoading = (s) => s.loading
export default loadingSlice.reducer