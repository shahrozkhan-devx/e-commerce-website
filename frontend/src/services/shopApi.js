import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { supabase } from "../lib/supabase";
export const shopApi = createApi({
    reducerPath: "shopApi",
    baseQuery: fetchBaseQuery({
        baseUrl: import.meta.env.VITE_API_URL || "/api",
        prepareHeaders: async (headers, { getState }) => {
            const user = getState().auth.user;
            if (user && supabase) {
                const { data, error } = await supabase.auth.getSession();
                if (error)
                    throw error;
                const token = data.session?.access_token;
                if (token)
                    headers.set("authorization", `Bearer ${token}`);
            }
            return headers;
        },
    }),
    tagTypes: ["Products"],
    endpoints: (builder) => ({
        getProducts: builder.query({
            query: () => "/products",
            providesTags: ["Products"],
        }),
        placeOrder: builder.mutation({
            query: (body) => ({
                url: "/orders",
                method: "POST",
                body,
            }),
        }),
    }),
});
export const { useGetProductsQuery, usePlaceOrderMutation } = shopApi;
