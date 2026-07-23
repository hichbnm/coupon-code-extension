import { Model, Types } from 'mongoose';
import { FileType, Role } from '../../../types/common';

export type IUser = {
  _id: Types.ObjectId;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  password: string;
  image: FileType;
  isActive: boolean;
  isVerified: boolean;
  watchList: String[];
  rewardBalance?: number;
  rewardHistory?: { points: number; reason: string; createdAt: Date }[];
};

export type ILoginResponse = {
  accessToken: string;
  userInfo: Partial<IUser | null>;
};

export type UserModel = {
  isUserExist(
    email: string
  ): Promise<Pick<IUser, '_id' | 'password' | 'role' | 'isActive'>>;
  isPasswordMatched(
    givenPassword: string,
    savedPassword: string
  ): Promise<boolean>;
} & Model<IUser>;

export type IUserFilters = {
  searchTerm?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phoneNumber?: string;
  role?: string;
};

export type IProductWithUserId = {
  userId: Types.ObjectId;
  productUrl: string;
}


export type IUserId = {
  userId: string;
}
