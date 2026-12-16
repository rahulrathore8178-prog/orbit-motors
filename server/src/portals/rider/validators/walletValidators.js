import z from "zod";

export const withdrawSchema = z.object({
    amount: z.coerce.number().int('Enter a whole rupee amount').positive('Enter an amount').max(1_000_000, 'Enter a smaller amount'),
})