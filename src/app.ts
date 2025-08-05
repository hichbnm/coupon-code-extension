import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import config from './config';
import globalErrorHandler from './app/middleware/globalErrorHandler';
import { ApplicationRouters } from './app/routes';
import {Puppeteer} from 'puppeteer';
const app: Application = express();

const allowedURL = [config.extension_url];

app.use(cors());

// parser
app.use(express.json());
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));

// access file
app.use('/file', express.static('uploads'));

// Routes
app.use('/api/v1', ApplicationRouters);

// No routes
app.use((req: Request, res: Response) => {
  return res.status(404).json({
    success: false,
    message: 'Not found',
    errorMessage: {
      path: req.originalUrl,
      message: 'Api not found!!! Wrong url, there is no route in this url.',
    },
  });
});

app.use(globalErrorHandler);

export default app;
