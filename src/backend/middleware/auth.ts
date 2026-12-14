import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from '../../../firebase-applet-config.json';
import { adminAuth } from '../../lib/firebase-admin.ts';

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  rawIdToken?: string;
  isAdmin?: boolean;
}

const DEFAULT_ADMIN_EMAILS = ['shimhyonju@gmail.com'];

function isInitialAdminEmail(email: string | undefined, verified: boolean | undefined): boolean {
  if (!email || !verified) return false;
  const normalized = email.trim().toLowerCase();
  const envAdmins = (process.env.ADMIN_EMAIL || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return DEFAULT_ADMIN_EMAILS.includes(normalized) || envAdmins.includes(normalized);
}

async function checkFirestoreAdminMarker(uid: string, idToken: string): Promise<boolean> {
  try {
    const projectId = firebaseConfig.projectId;
    const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${dbId}/documents/admins/${encodeURIComponent(uid)}`;
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Требуется авторизация.' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Отсутствует токен авторизации.' });
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decoded;
    req.rawIdToken = token;
    return next();
  } catch (error) {
    console.error('Auth verification failed:', error);
    return res.status(401).json({ error: 'Сессия недействительна или истекла.' });
  }
}

export async function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.firebaseUser || !req.rawIdToken) {
    return res.status(401).json({ error: 'Требуется авторизация.' });
  }

  if (isInitialAdminEmail(req.firebaseUser.email, req.firebaseUser.email_verified)) {
    req.isAdmin = true;
    return next();
  }

  if (req.firebaseUser.email_verified) {
    const hasMarker = await checkFirestoreAdminMarker(req.firebaseUser.uid, req.rawIdToken);
    if (hasMarker) {
      req.isAdmin = true;
      return next();
    }
  }

  return res.status(403).json({ error: 'Доступ разрешён только администраторам.' });
}
