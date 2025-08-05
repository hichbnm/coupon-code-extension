import mongoose from 'mongoose';
import { IGenericErrorMessages } from '../interfaces/error';
import { IGenericErrorResponse } from '../interfaces/common';

const handleValidationError = (
  error: mongoose.Error.ValidationError,
): IGenericErrorResponse => {
  const errors: IGenericErrorMessages[] = Object.values(error.errors).map(
    (singleError: mongoose.Error.ValidatorError | mongoose.Error.CastError) => {
      return {
        path: singleError?.path,
        message: singleError?.message,
      };
    },
  );

  const statusCode = 400;

  return {
    statusCode,
    message: 'Validation error',
    errorMessages: errors,
  };
};

export default handleValidationError;
