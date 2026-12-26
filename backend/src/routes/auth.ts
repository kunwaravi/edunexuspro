import { Router, Request, Response, NextFunction } from 'express';
import * as authService from '../services/authService';
import { authenticateToken, isAdmin } from '../middleware/auth';
import { validate, registerSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema, resendVerificationSchema } from '../middleware/validation';
import { rateLimiter } from '../middleware/rateLimiter';

const router = Router();

// Rate-limited to blunt credential-stuffing (login) and mass account creation
// (register). Same in-memory limiter already used on forgot/reset-password.
router.post('/register', rateLimiter(5, 300_000), validate(registerSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await authService.registerUser(req.body);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
});

router.post('/login', rateLimiter(10, 60_000), validate(loginSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await authService.loginUser(req.body);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// GET /api/auth/verify?token=... — verify email link token (single-use/expiry).
router.get('/verify', rateLimiter(20, 60_000), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const result = await authService.verifyEmailToken(token);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// POST /api/auth/resend-verification — resend verification link for an
// unverified account (generic response for unknown/verified emails, 60s cooldown).
router.post('/resend-verification', rateLimiter(5, 10 * 60_000), validate(resendVerificationSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await authService.resendVerificationEmail(req.body.email);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

// #86 + M-001: Forgot password — sends a real reset link via the SMTP service.
// Unknown emails get the same generic 200 (anti-enumeration); provider send
// failures return an honest non-2xx error (never a fake success).
router.post('/forgot-password', rateLimiter(5, 60_000), validate(forgotPasswordSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await authService.forgotPassword(req.body.email);
    if (result.status === 'failed' || result.status === 'not_configured' || result.status === 'quota_exceeded') {
      return res.status(result.statusCode).json({
        status: 'error',
        statusCode: result.statusCode,
        message: result.message,
        code: result.code,
      });
    }
    res.json({
      success: true,
      message: 'If an account exists for that email, a password reset link has been sent. Please check your inbox.'
    });
  } catch (error) {
    next(error);
  }
});

// #86: Reset password — frontend POSTs /auth/reset-password with { token, newPassword }.
router.post('/reset-password', rateLimiter(10, 60_000), validate(resetPasswordSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    await authService.resetPassword(req.body.token, req.body.newPassword);
    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (error) {
    next(error);
  }
});

// GET /api/auth/me - Fetch currently logged in student profile
router.get('/me', authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(req.user);
  } catch (error) {
    next(error);
  }
});

// GET /api/auth/admin/users - Fetch all users for admin dashboard dropdown
router.get('/admin/users', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const users = await authService.getAllUsers();
    res.json(users);
  } catch (error) {
    next(error);
  }
});

// DELETE /api/auth/admin/users/:userId - Delete a user (restricted to ADMIN, prevent self-deletion)
router.delete('/admin/users/:userId', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const targetUserId = parseInt(req.params.userId as string);
    const currentUserId = req.user.id;

    if (currentUserId === targetUserId) {
      return res.status(400).json({ message: 'Self-deletion is blocked. You cannot delete your own admin account.' });
    }

    await authService.deleteUser(targetUserId, currentUserId);
    res.json({ success: true, message: 'User account and all associated records deleted successfully.' });
  } catch (error) {
    next(error);
  }
});

// PUT /api/auth/admin/users/:userId - Update user details (restricted to ADMIN)
router.put('/admin/users/:userId', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const targetUserId = parseInt(req.params.userId as string);
    const updatedUser = await authService.updateUserByAdmin(targetUserId, req.body);
    res.json({ success: true, message: 'Candidate profile updated successfully.', user: updatedUser });
  } catch (error) {
    next(error);
  }
});

export default router;
