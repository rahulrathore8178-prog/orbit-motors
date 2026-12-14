import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api } from '../../api'
import { clearUser } from './authSlice'

// The customer's bookings, shared by the home page, "My bookings" and the service sheet so they never disagree.
const initialState = {
    list: null, // null = still loading
    error: '',
    openCode: null, // booking shown in the service sheet
    version: 0, // bumped by every local change, so an older poll response can't overwrite it
}

export const fetchBookings = createAsyncThunk('bookings/fetch', async (_, { getState }) => {
    const { version } = getState().bookings
    return { list: await api.myBookings(), version }
})

const slice = createSlice({
    name: 'bookings',
    initialState,
    reducers: {
        upsertBooking: (state, { payload }) => {
            state.version += 1
            if (!state.list) return
            const i = state.list.findIndex((b) => b.code === payload.code)
            if (i === -1) state.list.unshift(payload)
            else state.list[i] = payload
        },
        openService: (state, { payload }) => {
            state.openCode = payload
        },
        closeService: (state) => {
            state.openCode = null
        },
        resetBookings: () => initialState,
    },
    extraReducers: (builder) => {
        builder
            .addCase(fetchBookings.fulfilled, (state, { payload }) => {
                if (payload.version !== state.version && state.list) return
                state.list = payload.list
                state.error = ''
            })
            .addCase(fetchBookings.rejected, (state, { error }) => {
                state.error = error.message
                state.list ??= []
            })
            .addCase(clearUser, () => initialState)
    },
})

export const { upsertBooking, openService, closeService, resetBookings } = slice.actions
export const selectBookings = (s) => s.bookings.list
export const selectBookingsError = (s) => s.bookings.error
export const selectOpenBooking = (s) => s.bookings.list?.find((b) => b.code === s.bookings.openCode) ?? null
export default slice.reducer