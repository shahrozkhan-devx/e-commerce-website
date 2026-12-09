import { createSlice } from "@reduxjs/toolkit";
const authSlice = createSlice({
    name: "auth",
    initialState: { user: null, initialized: false },
    reducers: {
        setUser(state, action) {
            state.user = action.payload;
            state.initialized = true;
        },
    },
});
export const { setUser } = authSlice.actions;
export default authSlice.reducer;
