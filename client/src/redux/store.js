import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import bookingsReducer from './slices/bookingsSlice';
import loadingReducer from './slices/loadingSlice';

const store = configureStore({
    reducer: {
        auth: authReducer,
        bookings: bookingsReducer,
        loading: loadingReducer
    }
});

export default store;