import { randomUUID } from 'crypto';
import { getDbClient } from '../../../lib/apiAuth';
import { enforceRateLimitDistributed } from '../../../lib/rateLimit';

const BUCKET = 'moving-service-uploads';
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'video/mp4', 'video/quicktime', 'video/webm',
]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const rate = await enforceRateLimitDistributed(req, res, {
    keyPrefix: 'moving-service-upload-url',
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    return res.status(429).json({ success: false, error: 'Too many upload requests. Try again shortly.' });
  }

  const { batchId, fileName, mimeType, fileSize } = req.body || {};
  if (
    !UUID_PATTERN.test(batchId || '') ||
    typeof fileName !== 'string' || !fileName.trim() || fileName.length > 255 ||
    !ALLOWED_MIME_TYPES.has(mimeType) ||
    !Number.isInteger(fileSize) || fileSize <= 0 || fileSize > MAX_FILE_SIZE
  ) {
    return res.status(400).json({ success: false, error: 'Choose a supported image or video up to 20 MB.' });
  }

  try {
    const path = `${batchId}/${randomUUID()}`;
    const { data, error } = await getDbClient()
      .storage
      .from(BUCKET)
      .createSignedUploadUrl(path);

    if (error) throw error;
    return res.status(200).json({ success: true, path, uploadToken: data.token });
  } catch (error) {
    console.error('Moving service upload URL creation failed:', error);
    return res.status(500).json({ success: false, error: 'Unable to prepare this file for upload.' });
  }
}