import { z } from 'zod'

export const menuItemSchema = z.object({
  name: z.string().trim().min(2, 'Enter a name').max(80),
  description: z.string().trim().max(300).optional(),
  price: z.number({ error: 'Enter a price' }).positive('Must be above 0').max(10000).refine(v => Math.round(v * 100) === v * 100, 'At most 2 decimals'),
  preparation_minutes: z.number({ error: 'Enter minutes' }).int('Whole minutes').min(1, 'At least 1').max(180, 'At most 180'),
  category_id: z.string().min(1, 'Choose a category'),
  is_available: z.boolean(),
  is_vegetarian: z.boolean(),
})
export type MenuItemValues = z.infer<typeof menuItemSchema>

export const outletSettingsSchema = z.object({
  opening_time: z.string().regex(/^\d{2}:\d{2}/),
  closing_time: z.string().regex(/^\d{2}:\d{2}/),
  operating_days: z.array(z.number().int().min(0).max(6)).min(1, 'Choose at least one day'),
  slot_interval_minutes: z.number().int().min(5).max(60),
  max_orders_per_slot: z.number({ error: 'Enter a number' }).int().min(1).max(200),
  preparation_capacity: z.number({ error: 'Enter a number' }).int().min(1).max(1000),
  pickup_grace_minutes: z.number({ error: 'Enter a number' }).int().min(0).max(120),
  is_temporarily_closed: z.boolean(),
}).refine(v => v.closing_time.slice(0, 5) > v.opening_time.slice(0, 5), { path: ['closing_time'], message: 'Closing must be after opening' })
export type OutletSettingsValues = z.infer<typeof outletSettingsSchema>
