import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import bookingsReducer from './slices/bookingsSlice';

const store = configureStore({
    reducer: {
        auth: authReducer,
        bookings: bookingsReducer
    }
});

export default store;