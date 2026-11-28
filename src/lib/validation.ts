import { z } from "zod";

const text = (max: number) => z.string().trim().max(max);

export const createOrderSchema = z
  .object({
    scope: z.enum(["table", "po"]),
    tableToken: z.string().regex(/^[a-f0-9]{32}$/).optional(),
    orderType: z.enum(["dine_in", "takeaway", "preorder"]),
    paymentMethod: z.enum(["cash", "qris"]),
    customerName: text(60).default(""),
    customerPhone: text(20).default(""),
    note: text(200).default(""),
    items: z
      .array(
        z.object({
          itemId: z.string().uuid(),
          qty: z.number().int().min(1).max(50),
          optionIds: z.array(z.string().uuid()).max(20).default([]),
          note: text(100).default(""),
        }),
      )
      .min(1)
      .max(40),
  })
  .refine(
    (v) => (v.scope === "po" ? v.orderType === "preorder" : v.orderType !== "preorder" && !!v.tableToken),
    { message: "Jenis pesanan tidak sesuai." },
  );

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
