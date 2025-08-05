import httpStatus from 'http-status';
import ApiError from '../../../errors/ApiError';
import { User } from './auth.model';
import { IProductWithUserId, IUser, IUserFilters, IUserId } from './auth.interface';
import { sendEmail } from '../../../helpers/sendMail';
import { jwtHelpers } from '../../../helpers/jwtHelpers';
import config from '../../../config';
import { Secret } from 'jsonwebtoken';
import { UserInfoFromToken } from '../../../types/common';
import {
  IGenericResponse,
  IPaginationOptions,
} from '../../../interfaces/common';
import { calculatePagination } from '../../../helpers/paginationHelper';
import { userSearchableFields } from './auth.constant';
import { SortOrder, Types } from 'mongoose';
import { Request, Response } from 'express';
import { productModel } from '../couponextension/couponextension.model';
import { IApiResponse } from '../../../shared/sendResponse';

const signUp = async (
  payload: Partial<IUser>
): Promise<{
  userInfo: Partial<IUser | null>;
  accessToken: string;
  refreshToken: string;
}> => {
  const checkEmail = await User.findOne({ email: payload.email });
  if (checkEmail) {
    throw new ApiError(httpStatus.CONFLICT, 'Already used this email!!!');
  }

  const createdUser = await User.create({ ...payload });
  if (!createdUser) {
    throw new ApiError(httpStatus.INTERNAL_SERVER_ERROR, 'Sign up failed.');
  }

  // sending congratulation email
  sendEmail(
    createdUser.email,
    `
    <div>
      <p>Dear, ${createdUser.firstName} ${createdUser.lastName}</p>
      <p>you have successfully create your account for coupon extension.
      <p>Thanks for being with us.</p>
      <p>Best regards,<br> Coupon extension</p>
    </div>
  `,
    'Congratulation, Account created successfully.'
  );
  const accessToken = jwtHelpers.createToken(
    { id: createdUser._id, role: 'user' },
    config.jwt.secret as Secret,
    config.jwt.expires_in as string
  );

  const refreshToken = jwtHelpers.createToken(
    { id: createdUser.id },
    config.jwt.refresh_secret as Secret,
    config.jwt.refresh_expires_in as string
  );

  const result = await User.findById(createdUser.id, {
    createdAt: false,
    updatedAt: false,
  });

  return {
    userInfo: result,
    accessToken,
    refreshToken,
  };
};

const login = async (payload: {
  email: string;
  password: string;
}): Promise<{
  userInfo: Partial<IUser | null>;
  accessToken: string;
  refreshToken: string;
}> => {
  const { email, password } = payload;
  const isUserExist = await User.isUserExist(email);

  if (!isUserExist) {
    throw new ApiError(httpStatus.NOT_FOUND, "User doesn't exist.");
  }
  if (!isUserExist.isActive) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Your account is blocked.');
  }

  if (!(await User.isPasswordMatched(password, isUserExist.password))) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Password is incorrect.');
  }

  const { _id, role } = isUserExist;

  const accessToken = jwtHelpers.createToken(
    { id: _id, role: role },
    config.jwt.secret as Secret,
    config.jwt.expires_in as string
  );

  const refreshToken = jwtHelpers.createToken(
    { id: _id },
    config.jwt.refresh_secret as Secret,
    config.jwt.refresh_expires_in as string
  );

  return {
    userInfo: { _id, role },
    accessToken,
    refreshToken,
  };
};

const adminLogin = async (payload: {
  email: string;
  password: string;
}): Promise<{
  userInfo: Partial<IUser | null>;
  accessToken: string;
  refreshToken: string;
}> => {
  const { email, password } = payload;
  const isUserExist = await User.isUserExist(email);

  if (!isUserExist) {
    throw new ApiError(httpStatus.NOT_FOUND, "User doesn't exist.");
  }

  if (!isUserExist.isActive) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Your account is blocked.');
  }

  if (isUserExist.role !== 'admin') {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Your are not an admin.');
  }

  if (!(await User.isPasswordMatched(password, isUserExist.password))) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Password is incorrect.');
  }

  const { _id, role } = isUserExist;

  const accessToken = jwtHelpers.createToken(
    { id: _id, role: 'admin' },
    config.jwt.secret as Secret,
    config.jwt.expires_in as string
  );

  const refreshToken = jwtHelpers.createToken(
    { id: _id },
    config.jwt.refresh_secret as Secret,
    config.jwt.refresh_expires_in as string
  );

  return {
    userInfo: { _id, role },
    accessToken,
    refreshToken,
  };
};

const getOwnProfile = async (
  userInfo: UserInfoFromToken
): Promise<Partial<IUser>> => {
  const result = await User.findById(userInfo.id, {
    createdAt: false,
    _id: false,
  });

  if (!result) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Your profile is not exist!!!');
  }
  return result;
};

const singleUser = async (userId: string): Promise<Partial<IUser>> => {
  const result = await User.findById(userId);

  if (!result) {
    throw new ApiError(httpStatus.NOT_FOUND, 'User is not exist!!!');
  }
  return result;
};

const getAllUsers = async (
  filters: IUserFilters,
  paginationOptions: IPaginationOptions
): Promise<IGenericResponse<IUser[]>> => {
  const { searchTerm, ...filtersData } = filters;
  const { page, limit, skip, sortBy, sortOrder } =
    calculatePagination(paginationOptions);

  const andConditions = [];

  // searching data
  if (searchTerm) {
    andConditions.push({
      $or: userSearchableFields.map(field => ({
        [field]: {
          $regex: searchTerm,
          $options: 'i',
        },
      })),
    });
  }

  // filtering data
  if (Object.keys(filtersData).length) {
    andConditions.push({
      $and: Object.entries(filtersData).map(([field, value]) => ({
        [field]: value,
      })),
    });
  }

  const sortConditions: { [key: string]: SortOrder } = {};

  if (sortBy && sortOrder) {
    sortConditions[sortBy] = sortOrder;
  }

  const whereConditions =
    andConditions.length > 0 ? { $and: andConditions } : {};

  const result = await User.find(whereConditions, {
    firstName: 1,
    lastName: 1,
    email: 1,
    phoneNumber: 1,
    role: 1,
    isActive: 1,
    createdAt: 1,
  })
    .sort(sortConditions)
    .skip(skip)
    .limit(limit);

  const count = await User.countDocuments(whereConditions);
  return {
    meta: {
      page,
      limit,
      count,
    },
    data: result,
  };
};

const updateProfile = async (
  userInfo: UserInfoFromToken,
  payload: Partial<IUser>
): Promise<Partial<IUser>> => {
  
  if (payload.email) {
    throw new ApiError(
      httpStatus.UNAVAILABLE_FOR_LEGAL_REASONS,
      'Email can not be update!!!'
    );
  }

  const checkUser = await User.findById(userInfo.id);

  if (!checkUser) {
    throw new ApiError(httpStatus.CONFLICT, 'Your profile does not exist!!!');
  }

  const result = await User.findOneAndUpdate({ _id: userInfo.id }, payload, {
    new: true,
  });

  if (!result) {
    throw new ApiError(
      httpStatus.INTERNAL_SERVER_ERROR,
      'Something went wrong.'
    );
  }
  return {
    _id: result._id,
    firstName: result.firstName,
    lastName: result.lastName,
    email: result.email,
  };
};

const changePassword = async (
  userInfo: UserInfoFromToken,
  payload: {
    oldPassword: string;
    newPassword: string;
  }
): Promise<void> => {
  const { oldPassword, newPassword } = payload;
  const isUserExist = await User.findById(userInfo.id).select({
    password: true,
  });

  if (!isUserExist) {
    throw new ApiError(httpStatus.NOT_FOUND, 'User does not exist');
  }

  if (!(await User.isPasswordMatched(oldPassword, isUserExist.password))) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Old Password is incorrect');
  }

  isUserExist.password = newPassword;
  try {
    isUserExist.save();
  } catch (error) {
    throw new ApiError(
      httpStatus.INTERNAL_SERVER_ERROR,
      'Something went wrong.'
    );
  }
};

const addProductoWatchList = async (
  payload : IProductWithUserId
) => {
  const userId = payload.userId;
  const productUrl = payload.productUrl;
  if (!Types.ObjectId.isValid(userId)) {
    return { statusCode: 500, success: false, message: 'Invalid user ID' };
  }

  try {
      const user = await User.findByIdAndUpdate(
          userId,
          { $addToSet: { watchList: productUrl } }, // Use $addToSet to avoid duplicates
          { new: true } // Return the updated document
      );

      if (!user) {
          return { statusCode: 500, success: false, message: 'User not found' };
      }

      return { statusCode: 200, success: true, message: "Added to watchList" };
  } catch (error) {
      console.error('Error adding to watch list:', error);
      return { statusCode: 500, success: false, message: 'Error adding to watch list' };
  }
}

const removeProductFromWatchList = async (
  payload: IProductWithUserId
) => {
  const userId = payload.userId;
  const productUrl = payload.productUrl;
  if (!Types.ObjectId.isValid(userId)) {
      return { statusCode: 500, success: false, message: 'Invalid user ID' };
  }

  try {
      const user = await User.findByIdAndUpdate(
          userId,
          { $pull: { watchList: productUrl } }, // Use $pull to remove the product URL
          { new: true } // Return the updated document
      );

      if (!user) {
          return { statusCode: 500, success: false, message: 'User not found' };
      }

      return { statusCode: 200, success: true, message: "Product Removed Successfully." };
  } catch (error) {
      console.error('Error removing from watch list:', error);
      return { statusCode: 500, success: false, message: 'Error removing from watch list' };
  }
}



export const getUserWatchList = async (userId: string): Promise<IApiResponse<any>> => {
  if (!Types.ObjectId.isValid(userId)) {
    return { statusCode: 400, success: false, message: 'Invalid user ID' };
  }

  try {
    const user: IUser | null = await User.findById(userId).select('watchList').lean();

    if (!user) {
      return {
        statusCode: 404,
        success: false,
        message: 'User not found',
      };
    }

    const watchList = user.watchList || []; // Ensure watchList is an array
    console.log(watchList);
    if (watchList.length === 0) {
      return {
        statusCode: 200,
        success: true,
        message: 'User has no products in their watchlist',
        data: {},
      };
    }

    // Fetch the product details using product URLs from the watchList
    const products = await productModel.find({
      productUrl: { $in: watchList },
    });

    console.log(products);

    // Format the response to match the desired structure
    const userWatchList: any = {};
    products.forEach((product, index) => {
      userWatchList[`product${index + 1}`] = {
        productUrl: product.productUrl,
        productTitle: product.productTitle || 'Not Available', // Default value if not found
        productImageUrl: product.productImageUrl || '', // Default value if not found
        price: product.price || '',
        currency: product.currency || ''
      };
    });
    console.log(userWatchList)
    return {
      statusCode: 200,
      success: true,
      data: { userWatchList },
    };
  } catch (error) {
    console.error('Error fetching user watchlist:', error);
    return {
      statusCode: 500,
      success: false,
      message: 'Error fetching user watchlist',
    };
  }
};


export const AuthService = {
  signUp,
  login,
  adminLogin,
  getOwnProfile,
  singleUser,
  getAllUsers,
  updateProfile,
  changePassword,
  addProductoWatchList,
  removeProductFromWatchList,
  getUserWatchList
};
