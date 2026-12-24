import crypto from 'crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { ROLES } from '../constants/roles';
import { User, IUser } from '../models/User';
import { AppError } from '../utils/AppError';

export const generateTokens = (user: IUser) => {
  const payload = {
    sub: user._id.toString(),
    email: user.email,
    role: user.role,
  };

  const accessToken = jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  } as SignOptions);

  const refreshToken = jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN,
  } as SignOptions);

  return { accessToken, refreshToken };
};

export const sanitizeUser = (user: IUser) => ({
  id: user._id.toString(),
  fullName: user.fullName,
  email: user.email,
  role: user.role,
  phone: user.phone,
  institution: user.institution,
  courseOrField: user.courseOrField,
  avatarUrl: user.avatarUrl,
  isActive: user.isActive,
  createdAt: user.createdAt,
});

export const registerStudent = async (input: {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  institution?: string;
  courseOrField?: string;
}) => {
  const existing = await User.findOne({ email: input.email.toLowerCase() });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  // Public registration is strictly locked to STUDENT role
  const user = await User.create({
    fullName: input.fullName,
    email: input.email.toLowerCase(),
    password: input.password,
    role: ROLES.STUDENT,
    phone: input.phone,
    institution: input.institution,
    courseOrField: input.courseOrField,
  });

  const { accessToken, refreshToken } = generateTokens(user);
  user.refreshTokenHash = await bcrypt.hash(refreshToken, 10);
  user.lastLoginAt = new Date();
  await user.save();

  return {
    user: sanitizeUser(user),
    accessToken,
    refreshToken,
  };
};

export const loginUser = async (email: string, password: string) => {
  const user = await User.findOne({ email: email.toLowerCase() }).select(
    '+password +refreshTokenHash'
  );

  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Contact support.', 403);
  }

  const { accessToken, refreshToken } = generateTokens(user);
  user.refreshTokenHash = await bcrypt.hash(refreshToken, 10);
  user.lastLoginAt = new Date();
  await user.save();

  return {
    user: sanitizeUser(user),
    accessToken,
    refreshToken,
  };
};

export const refreshAccessToken = async (token: string) => {
  if (!token) {
    throw new AppError('Refresh token is required.', 401);
  }

  let decoded: { sub: string };
  try {
    decoded = jwt.verify(token, env.JWT_REFRESH_SECRET) as { sub: string };
  } catch {
    throw new AppError('Invalid or expired refresh token.', 401);
  }

  const user = await User.findById(decoded.sub).select('+refreshTokenHash');
  if (!user || !user.refreshTokenHash || !user.isActive) {
    throw new AppError('Session expired. Please log in again.', 401);
  }

  const isMatch = await bcrypt.compare(token, user.refreshTokenHash);
  if (!isMatch) {
    throw new AppError('Invalid refresh token.', 401);
  }

  const { accessToken, refreshToken: newRefreshToken } = generateTokens(user);
  user.refreshTokenHash = await bcrypt.hash(newRefreshToken, 10);
  await user.save();

  return {
    accessToken,
    refreshToken: newRefreshToken,
  };
};

export const logoutUser = async (userId: string) => {
  await User.findByIdAndUpdate(userId, { refreshTokenHash: null });
};

export const requestPasswordReset = async (email: string) => {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    // Do not reveal whether email exists
    return { resetToken: null };
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

  user.resetPasswordToken = hashedToken;
  user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
  await user.save();

  return { resetToken: rawToken };
};

export const resetPasswordWithToken = async (rawToken: string, newPassword: string) => {
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpires: { $gt: new Date() },
  }).select('+resetPasswordToken +resetPasswordExpires');

  if (!user) {
    throw new AppError('Password reset token is invalid or has expired.', 400);
  }

  user.password = newPassword;
  user.resetPasswordToken = null;
  user.resetPasswordExpires = null;
  user.refreshTokenHash = null;
  await user.save();
};
