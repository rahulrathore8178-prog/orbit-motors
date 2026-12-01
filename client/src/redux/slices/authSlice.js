import { createSlice } from '@reduxjs/toolkit'

const authSlice = createSlice({
    name: 'auth',
    initialState: {
        user: null,   // { id, name, email, phone, role }
        ready: false, // true once the initial api.me() check finished
    },
    reducers: {
        setUser: (state, action) => {
            state.user = action.payload
        },
        clearUser: (state) => {
            state.user = null
        },
        setReady: (state, action) => {
            state.ready = action.payload
        },
    },
})

export const { setUser, clearUser, setReady } = authSlice.actions

export const selectUser = (s) => s.auth.user
export const selectReady = (s) => s.auth.ready
export const selectIsAuthenticated = (s) => !!s.auth.user
export const selectRole = (s) => s.auth.user?.role ?? null

export default authSlice.reducer