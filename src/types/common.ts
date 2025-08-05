import { Types } from 'mongoose';
import { DiskTypeEnum } from '../enums/user';


export type Role = 'admin' | 'user';

/**
 * Image / video or any type of file description
 */
export type FileType = {
  diskType: DiskTypeEnum;
  path: string;
  originalName: string;
  modifiedName: string;
};

export type UserInfoFromToken = {
  id: Types.ObjectId;
  role: Role;
  iat: number;
  exp: number;
};
