import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { registerSchema, loginSchema } from '../validators/auth.validator';
import { createVideoSchema } from '../validators/video.validator';
import { createCommentSchema, createReportSchema } from '../validators/social.validator';
import { adminSystemConfigSchema } from '../validators/admin.validator';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../utils/jwt';
import { extractHashtags } from '../services/video.service';
import { verifyVideoMagicBytes } from '../middlewares/upload.middleware';
import { csrfOriginGuard } from '../middlewares/csrf.middleware';

test('Auth validators accept valid registration and reject weak passwords', () => {
  const valid = registerSchema.safeParse({
    displayName: 'Linh Creative',
    username: 'linh.creative',
    email: 'linh@example.com',
    password: 'Password123',
    confirmPassword: 'Password123',
  });
  assert.equal(valid.success, true);

  const weak = registerSchema.safeParse({
    displayName: 'Linh',
    username: 'linh',
    email: 'linh@example.com',
    password: 'short',
    confirmPassword: 'short',
  });
  assert.equal(weak.success, false);

  const loginOk = loginSchema.safeParse({ identifier: 'linh.creative', password: 'Password123' });
  assert.equal(loginOk.success, true);
});

test('JWT signing, verification, and SHA-256 hashing work correctly', () => {
  const access = signAccessToken({ sub: 'user_1', role: 'USER', username: 'linh' });
  const decoded = verifyAccessToken(access);
  assert.equal(decoded.sub, 'user_1');
  assert.equal(decoded.role, 'USER');
  assert.equal(decoded.username, 'linh');

  const refresh = signRefreshToken('user_1');
  const decodedRefresh = verifyRefreshToken(refresh.token);
  assert.equal(decodedRefresh.sub, 'user_1');
  assert.equal(decodedRefresh.jti, refresh.jti);

  const h1 = hashToken(refresh.token);
  const h2 = hashToken(refresh.token);
  assert.equal(h1, h2);
  assert.equal(h1.length, 64);
});

test('extractHashtags parses unique clean tags from both fields and description', () => {
  const tags = extractHashtags('#Saigon, coding #TECH', 'Hello #saigon #VibeShort!');
  assert.deepEqual(tags, ['saigon', 'coding', 'tech', 'vibeshort']);
});

test('verifyVideoMagicBytes distinguishes valid MP4/WebM from spoofed files', async () => {
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'vibeshort-test-'));
  try {
    const mp4Path = path.join(tmpDir, 'valid.mp4');
    await fs.promises.writeFile(
      mp4Path,
      Buffer.from([0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d])
    );
    assert.equal(await verifyVideoMagicBytes(mp4Path), 'video/mp4');

    const webmPath = path.join(tmpDir, 'valid.webm');
    await fs.promises.writeFile(
      webmPath,
      Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01])
    );
    assert.equal(await verifyVideoMagicBytes(webmPath), 'video/webm');

    const fakePath = path.join(tmpDir, 'fake.mp4');
    await fs.promises.writeFile(fakePath, Buffer.from('not a real video file'));
    assert.equal(await verifyVideoMagicBytes(fakePath), null);
  } finally {
    await fs.promises.rm(tmpDir, { recursive: true, force: true });
  }
});

test('Video, comment, report, and admin validators enforce schema rules', () => {
  assert.equal(createVideoSchema.safeParse({ title: 'My Short', allowComments: 'true' }).success, true);
  assert.equal(createCommentSchema.safeParse({ content: 'Great video!' }).success, true);
  assert.equal(
    createReportSchema.safeParse({
      targetType: 'VIDEO',
      targetId: 'vid_1',
      category: 'SPAM',
      reason: 'Repeated spam links in description',
    }).success,
    true
  );
  assert.equal(
    adminSystemConfigSchema.safeParse({ maxVideoSizeMb: 150, allowedMimeTypes: 'video/mp4,video/webm' })
      .success,
    true
  );
});

test('csrfOriginGuard allows trusted origin and blocks untrusted origin', () => {
  let allowedErr: unknown = undefined;
  csrfOriginGuard(
    { headers: { origin: 'http://localhost:5173' } } as never,
    {} as never,
    (err?: unknown) => {
      allowedErr = err;
    }
  );
  assert.equal(allowedErr, undefined);

  let blockedErr: any = undefined;
  csrfOriginGuard(
    { headers: { origin: 'https://evil.example.com' } } as never,
    {} as never,
    (err?: unknown) => {
      blockedErr = err;
    }
  );
  assert.equal(blockedErr?.statusCode, 403);
  assert.equal(blockedErr?.code, 'CSRF_BLOCKED');
});
