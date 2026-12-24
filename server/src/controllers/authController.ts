import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { AuthRequest } from '../middleware/authMiddleware';
import * as authService from '../services/authService';
import { sendSuccess } from '../utils/apiResponse';

const REFRESH_COOKIE_NAME = 'tsc_refresh_token';

const setRefreshCookie = (res: Response, token: string) => {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
};

export const register = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await authService.registerStudent(req.body);
    setRefreshCookie(res, result.refreshToken);

    return sendSuccess(res, 201, 'Student account registered successfully.', {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
  } catch (err) {
    next(err);
  }
};

export const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body;
    const result = await authService.loginUser(email, password);
    setRefreshCookie(res, result.refreshToken);

    return sendSuccess(res, 200, 'Login successful.', {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
  } catch (err) {
    next(err);
  }
};

export const logout = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (req.user?.id) {
      await authService.logoutUser(req.user.id);
    }
    res.clearCookie(REFRESH_COOKIE_NAME);
    return sendSuccess(res, 200, 'Logged out successfully.');
  } catch (err) {
    next(err);
  }
};

export const refresh = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
    const result = await authService.refreshAccessToken(token);
    setRefreshCookie(res, result.refreshToken);

    return sendSuccess(res, 200, 'Token refreshed successfully.', {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
  } catch (err) {
    next(err);
  }
};

export const forgotPassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { resetToken } = await authService.requestPasswordReset(req.body.email);

    // In development/test, return token for testing; in production, send via email service
    return sendSuccess(
      res,
      200,
      'If an account exists with this email, a password reset instruction has been generated.',
      env.NODE_ENV !== 'production' && resetToken ? { resetToken } : undefined
    );
  } catch (err) {
    next(err);
  }
};

export const resetPassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { token, password } = req.body;
    await authService.resetPasswordWithToken(token, password);
    return sendSuccess(res, 200, 'Password has been reset successfully. Please log in.');
  } catch (err) {
    next(err);
  }
};
