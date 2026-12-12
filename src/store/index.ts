import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { useDispatch, useSelector } from 'react-redux';
import { baseApi } from './baseApi';
import chatReducer from './chatSlice';

export const store = configureStore({
  reducer: {
    [baseApi.reducerPath]: baseApi.reducer,
    chat: chatReducer,
  },
  // The API middleware handles caching, refetching and cache lifetimes.
  middleware: (getDefault) => getDefault().concat(baseApi.middleware),
});

// Refetch on window focus / network reconnect where a query opts in.
setupListeners(store.dispatch);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

// Typed hooks: components never write RootState/AppDispatch themselves.
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
