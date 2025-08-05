import { Request, Response } from 'express';
import httpStatus from 'http-status';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { AuthService } from './auth.service';
import { ILoginResponse, IUser } from './auth.interface';
import config from '../../../config';
import { ENUM_COOKIE_NAME } from '../../../enums/user';
import { UserInfoFromToken } from '../../../types/common';
import { IGenericResponse } from '../../../interfaces/common';
import pick from '../../../helpers/pick';
import { userFilterableFields } from './auth.constant';
import { paginationFields } from '../../../constant';

const signUp = catchAsync(async (req: Request, res: Response) => {
  const resultWithRefreshToken = await AuthService.signUp(req.body);
  const { refreshToken, ...result } = resultWithRefreshToken;

  const cookieOptions = {
    secure: config.env === 'production',
    httpOnly: true,
    maxAge: 10000,
  };

  res.cookie(ENUM_COOKIE_NAME.REFRESH_TOKEN, refreshToken, cookieOptions);

  sendResponse<ILoginResponse>(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Signup successfully!',
    data: result,
  });
});

const login = catchAsync(async (req: Request, res: Response) => {
  const resultWithRefreshToken = await AuthService.login(req.body);
  const { refreshToken, ...result } = resultWithRefreshToken;

  const cookieOptions = {
    secure: config.env === 'production',
    httpOnly: true,
    maxAge: 1 * 24 * 60 * 60 * 1000, // 1 day,
  };

  res.cookie(ENUM_COOKIE_NAME.REFRESH_TOKEN, refreshToken, cookieOptions);

  sendResponse<ILoginResponse>(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'User logged in successfully!',
    data: result,
  });
});

const adminLogin = catchAsync(async (req: Request, res: Response) => {
  const resultWithRefreshToken = await AuthService.adminLogin(req.body);
  const { refreshToken, ...result } = resultWithRefreshToken;

  const cookieOptions = {
    secure: config.env === 'production',
    httpOnly: true,
    maxAge: 10000,
  };

  res.cookie(ENUM_COOKIE_NAME.REFRESH_TOKEN, refreshToken, cookieOptions);

  sendResponse<ILoginResponse>(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Admin logged in successfully!',
    data: result,
  });
});

const getOwnProfile = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.getOwnProfile(req.user as UserInfoFromToken);

  sendResponse<Partial<IUser>>(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Profile retrieve successfully!',
    data: result,
  });
});

const singleUser = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.singleUser(req.params?.id);

  sendResponse<Partial<IUser>>(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'User retrieve successfully!',
    data: result,
  });
});

const getAllUsers = catchAsync(async (req: Request, res: Response) => {
  const filters = pick(req.query, userFilterableFields);
  const paginationOptions = pick(req.query, paginationFields);
  const result = await AuthService.getAllUsers(filters, paginationOptions);

  sendResponse<Partial<IUser>[]>(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'All user retrieve Successfully!',
    meta: result.meta,
    data: result.data,
  });
});

const updateProfile = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.updateProfile(
    req.user as UserInfoFromToken,
    req.body
  );

  sendResponse<Partial<IUser>>(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Profile updated Successfully!',
    data: result,
  });
});

const changePassword = catchAsync(async (req: Request, res: Response) => {
  const userInfo = req?.user;

  await AuthService.changePassword(userInfo as UserInfoFromToken, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Password changed Successfully.',
  });
});

const addProductoWatchList = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.addProductoWatchList(req.body);
  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message
  })
})


const removeProductFromWatchList = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.removeProductFromWatchList(req.body);
  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message
  })
})

const isAuthenticated = catchAsync(async (req: Request, res: Response) => {
  sendResponse(res, {
    statusCode: 200,
    success: true
  })
})

const getUserWatchList = catchAsync(async (req: Request, res: Response) => {
  console.log(req.params)
  const userid = req.params.userId;
  const result = await AuthService.getUserWatchList(userid);
  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message,
    data: result.data
  })
})

export const AuthController = {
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
  isAuthenticated,
  getUserWatchList
};
