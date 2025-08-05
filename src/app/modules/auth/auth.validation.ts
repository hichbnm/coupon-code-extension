import { z } from 'zod';

const signUpSchema = z.object({
  body: z
    .object({
      firstName: z
        .string({
          required_error: 'User first name is required',
        })
        .min(1, 'User first name is required'),
      lastName: z
        .string({
          required_error: 'User last name is required',
        })
        .min(1, 'User last name is required'),
      email: z
        .string({
          required_error: 'Email is required',
        })
        .email({
          message: 'Not a valid email',
        }),
      phoneNumber: z
        .string({
          required_error: 'Phone number is required',
        })
        .min(1, 'Phone number is required'),
      password: z
        .string({
          required_error: 'Password is required',
        })
        .min(4, { message: 'At least 4 characters.' })
        .max(20, { message: 'At most 20 characters.' }),
    })
    .strict(),
});

const loginZodSchema = z.object({
  body: z
    .object({
      email: z
        .string({
          required_error: 'email is required',
        })
        .email({ message: 'Invalid email format' }),
      password: z.string({
        required_error: 'password is required',
      }),
    })
    .strict(),
});

const updateProfileZodSchema = z.object({
  body: z
    .object({
      firstName: z.string().optional(),
      lastName: z.string().optional(),
      phoneNumber: z.string().optional(),
    })
    .strict(),
});

const changePasswordZodSchema = z.object({
  body: z
    .object({
      oldPassword: z.string({
        required_error: 'Old password is required',
      }),
      newPassword: z
        .string({
          required_error: 'New password is required',
        })
        .min(4, {
          message: 'New Password too short - should be 4 characters minimum.',
        })
        .max(20, { message: 'At most 20 characters.' }),
    })
    .strict(),
});

export const UserValidation = {
  signUpSchema,
  loginZodSchema,
  updateProfileZodSchema,
  changePasswordZodSchema,
};
