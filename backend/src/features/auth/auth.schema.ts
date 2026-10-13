import z from "zod";

export const authSchema = z.object({
    name: z.string().min(1),
    password: z.string().min(1)
})
