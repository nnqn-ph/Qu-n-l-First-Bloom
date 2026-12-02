import { z } from 'zod';

export const createUserSchema = z.object({
  username: z.string().min(3, 'Tên đăng nhập phải có ít nhất 3 ký tự').regex(/^[a-zA-Z0-9_.-]+$/, 'Tên đăng nhập chỉ chứa chữ cái, số, dấu gạch dưới, gạch ngang hoặc chấm'),
  password: z.string().min(6, 'Mật khẩu phải có ít nhất 6 ký tự'),
  fullName: z.string().min(2, 'Họ và tên phải có ít nhất 2 ký tự'),
  phone: z
    .string()
    .optional()
    .nullable()
    .or(z.literal(''))
    .transform((v) => (!v || v.trim() === '' ? undefined : v.trim()))
    .refine((v) => v === undefined || v.length <= 10, {
      message: 'Số điện thoại không được dài hơn 10 ký tự (SĐT ở Việt Nam chỉ dài 10 số)',
    })
    .refine((v) => v === undefined || (/^[0-9]+$/.test(v) && v.length === 10 && v.startsWith('0')), {
      message: 'Số điện thoại Việt Nam phải có đủ 10 chữ số và bắt đầu bằng số 0',
    }),
  roleId: z.enum(['ADMIN', 'STAFF']).default('STAFF'),
});

export const updateUserSchema = z.object({
  fullName: z.string().min(2, 'Họ và tên phải có ít nhất 2 ký tự').optional(),
  phone: z
    .string()
    .optional()
    .nullable()
    .or(z.literal(''))
    .transform((v) => (v === undefined ? undefined : !v || v.trim() === '' ? null : v.trim()))
    .refine((v) => v === undefined || v === null || v.length <= 10, {
      message: 'Số điện thoại không được dài hơn 10 ký tự (SĐT ở Việt Nam chỉ dài 10 số)',
    })
    .refine((v) => v === undefined || v === null || (/^[0-9]+$/.test(v) && v.length === 10 && v.startsWith('0')), {
      message: 'Số điện thoại Việt Nam phải có đủ 10 chữ số và bắt đầu bằng số 0',
    }),
  roleId: z.enum(['ADMIN', 'STAFF']).optional(),
  password: z
    .string()
    .optional()
    .or(z.literal(''))
    .transform((v) => (!v || v.trim() === '' ? undefined : v.trim()))
    .refine((v) => v === undefined || v.length >= 6, {
      message: 'Mật khẩu mới phải có ít nhất 6 ký tự',
    }),
});

export const updateUserStatusSchema = z.object({
  isActive: z.boolean(),
});

export type CreateUserDto = z.infer<typeof createUserSchema>;
export type UpdateUserDto = z.infer<typeof updateUserSchema>;
export type UpdateUserStatusDto = z.infer<typeof updateUserStatusSchema>;
