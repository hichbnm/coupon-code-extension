import bcrypt from 'bcrypt';
import { IUser, UserModel } from './auth.interface';
import { model, Schema } from 'mongoose';
import { diskType, userRoles } from '../../../constant';
import config from '../../../config';
import { productModel } from '../couponextension/couponextension.model';

const UserSchema = new Schema<IUser, UserModel>(
  {
    firstName: {
      type: String,
      required: [true, 'User first name is required'],
    },
    lastName: {
      type: String,
      required: [true, 'User last name is required'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
    },
    role: {
      type: String,
      enum: userRoles,
      required: [true, 'Role is required'],
      default: 'user',
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      select: 0,
    },
    watchList: {
      type: [String], // product url
      required: false, // Not required
      default: [], // Optional: Default to an empty array
    },
    image: {
      type: {
        diskType: {
          type: String,
          enum: diskType,
          required: [true, 'Image disk type is required'],
        },
        path: {
          type: String,
          required: [true, 'Image url is required'],
        },
        originalName: {
          type: String,
          required: [true, 'Image original name is required'],
        },
        modifiedName: {
          type: String,
          required: [true, 'Image modified name is required'],
        },
      },
      required: false,
    },
    isActive: {
      type: Boolean,
      required: true,
      default: true,
    },
    isVerified: {
      type: Boolean,
      required: true,
      default: false,
    },
    rewardBalance: {
      type: Number,
      required: false,
      default: 0
    },
    rewardHistory: {
      type: [
        {
          points: { type: Number, required: true },
          reason: { type: String, required: true },
          createdAt: { type: Date, default: Date.now }
        }
      ],
      required: false,
      default: []
    }
  },
  {
    timestamps: true,
  }
);

UserSchema.statics.isUserExist = async function (
  email: string
): Promise<IUser | null> {
  return await User.findOne(
    { email },
    { _id: 1, password: 1, role: 1, isActive: 1 }
  );
};

// matching password
UserSchema.statics.isPasswordMatched = async function (
  givenPassword: string,
  savedPassword: string
): Promise<boolean> {
  return await bcrypt.compare(givenPassword, savedPassword);
};

// automatically hashed password
UserSchema.pre('save', async function (next) {
  const doc: any = this as any;
  if (doc.isModified('password')) {
    doc.password = await bcrypt.hash(
      doc.password,
      Number(config.jwt.bcrypt_salt_rounds)
    );
  }
  next();
});

export const User = model<IUser, UserModel>('User', UserSchema);
