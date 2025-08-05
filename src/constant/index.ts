import { DiskTypeEnum } from '../enums/user';
import { Role } from '../types/common';

export const paginationFields = ['page', 'limit', 'sortBy', 'sortOrder'];

export const userRoles: Role[] = ['user', 'admin'];

export const diskType: DiskTypeEnum[] = ['LOCAL', 'REMOTE'];
