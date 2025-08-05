import { JwtPayload } from 'jsonwebtoken';
import { FileType } from './common';

declare global {
  namespace Express {
    interface Request {
      user: JwtPayload | null;
      image: FileType | null;
    }
  }
}
