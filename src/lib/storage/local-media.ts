// Local filesystem media storage helper for DATA_MODE=local & Tauri desktop
import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import type { MediaType } from '@/types/media'

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024 // 10 MB
export const MAX_AUDIO_BYTES = 25 * 1024 * 1024 // 25 MB

export const ALLOWED_IMAGE_MIMES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
}

export const ALLOWED_AUDIO_MIMES: Record<string, string> = {
  'audio/webm': '.webm',
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/m4a': '.m4a',
  'audio/ogg': '.ogg',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/aac': '.aac',
  'audio/flac': '.flac',
}

export class MediaStorageError extends Error {
  readonly status: number
  constructor(message: string, status = 400) {
    super(message)
    this.name = 'MediaStorageError'
    this.status = status
  }
}

/** Strip MIME parameters like ";codecs=opus" and lowercase. */
export function normalizeMimeType(raw: string | null | undefined): string {
  if (!raw) return ''
  return raw.split(';')[0].trim().toLowerCase()
}

/** Infer media_type ('image' | 'audio') from normalized MIME type. */
export function inferMediaTypeFromMime(rawMime: string): MediaType | null {
  const mime = normalizeMimeType(rawMime)
  if (mime in ALLOWED_IMAGE_MIMES) return 'image'
  if (mime in ALLOWED_AUDIO_MIMES) return 'audio'
  return null
}

/** Resolve base media storage directory: `<dbDir>/media` (or `MEDIA_STORAGE_DIR` override). */
export function getMediaRootDir(): string {
  if (process.env.MEDIA_STORAGE_DIR) {
    return path.resolve(process.env.MEDIA_STORAGE_DIR)
  }
  const dbUrl = process.env.DATABASE_URL || 'file:./data/family.db'
  const dbPath = dbUrl.replace(/^file:/, '')
  const dbDir = path.resolve(path.dirname(dbPath))
  return path.join(dbDir, 'media')
}

/**
 * Safely resolve a stored relative media path (e.g. "12/17345-abc.webm") inside `mediaRoot`.
 * Rejects path traversal (`..`), null bytes, backslashes, or absolute paths.
 */
export function resolveSafeMediaPath(relativePath: string): string {
  if (!relativePath || relativePath.includes('\0')) {
    throw new MediaStorageError('Đường dẫn tệp không hợp lệ', 400)
  }
  const normalized = relativePath.replace(/\\/g, '/')
  if (normalized.startsWith('/') || path.isAbsolute(normalized)) {
    throw new MediaStorageError('Đường dẫn tệp không hợp lệ', 400)
  }
  const segments = normalized.split('/').filter(Boolean)
  if (segments.length === 0 || segments.some((seg) => seg === '..' || seg === '.')) {
    throw new MediaStorageError('Đường dẫn tệp không hợp lệ', 400)
  }

  const root = getMediaRootDir()
  const resolved = path.resolve(root, ...segments)
  const rootWithSep = root.endsWith(path.sep) ? root : `${root}${path.sep}`
  if (resolved !== root && !resolved.startsWith(rootWithSep)) {
    throw new MediaStorageError('Truy cập đường dẫn bị từ chối', 403)
  }
  return resolved
}

export interface SaveMediaFileInput {
  lineageId: number
  buffer: Buffer
  mimeType: string
  originalFilename?: string | null
  expectedMediaType?: MediaType
}

export interface SavedMediaFile {
  relativePath: string
  absolutePath: string
  mimeType: string
  mediaType: MediaType
  fileSizeBytes: number
  originalFilename: string | null
}

/** Validate MIME & size and persist buffer under `<mediaRoot>/<lineageId>/`. */
export async function saveMediaFile(input: SaveMediaFileInput): Promise<SavedMediaFile> {
  const lineageId = Number(input.lineageId)
  if (!Number.isInteger(lineageId) || lineageId <= 0) {
    throw new MediaStorageError('lineageId không hợp lệ', 400)
  }

  const mime = normalizeMimeType(input.mimeType)
  const detectedType = inferMediaTypeFromMime(mime)
  if (!detectedType) {
    throw new MediaStorageError(
      `Định dạng tệp "${input.mimeType}" không được hỗ trợ. Chỉ chấp nhận ảnh (JPEG, PNG, WebP, GIF, AVIF) và âm thanh (WebM, MP3, M4A, OGG, WAV, AAC, FLAC).`,
      415,
    )
  }

  if (input.expectedMediaType && input.expectedMediaType !== detectedType) {
    throw new MediaStorageError(
      `Loại tệp không khớp: yêu cầu ${input.expectedMediaType}, nhận được ${detectedType}.`,
      400,
    )
  }

  const fileSizeBytes = input.buffer.byteLength
  if (fileSizeBytes === 0) {
    throw new MediaStorageError('Tệp tải lên rỗng', 400)
  }

  const maxBytes = detectedType === 'audio' ? MAX_AUDIO_BYTES : MAX_IMAGE_BYTES
  if (fileSizeBytes > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024))
    throw new MediaStorageError(
      `Dung lượng tệp vượt quá giới hạn ${maxMb}MB cho ${detectedType === 'audio' ? 'âm thanh' : 'hình ảnh'}.`,
      413,
    )
  }

  const ext =
    detectedType === 'audio'
      ? ALLOWED_AUDIO_MIMES[mime]
      : ALLOWED_IMAGE_MIMES[mime]

  const safeName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`
  const relativePath = `${lineageId}/${safeName}`
  const absolutePath = resolveSafeMediaPath(relativePath)

  await fs.promises.mkdir(path.dirname(absolutePath), { recursive: true })
  await fs.promises.writeFile(absolutePath, input.buffer)

  return {
    relativePath,
    absolutePath,
    mimeType: mime,
    mediaType: detectedType,
    fileSizeBytes,
    originalFilename: input.originalFilename ? path.basename(input.originalFilename) : null,
  }
}

/** Delete a stored media file (no-op if already removed). */
export async function deleteMediaFile(relativePath: string): Promise<void> {
  try {
    const absolutePath = resolveSafeMediaPath(relativePath)
    await fs.promises.unlink(absolutePath)
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code
    if (code === 'ENOENT') return
    throw err
  }
}

export async function statMediaFile(relativePath: string): Promise<{ absolutePath: string; size: number }> {
  const absolutePath = resolveSafeMediaPath(relativePath)
  try {
    const stat = await fs.promises.stat(absolutePath)
    if (!stat.isFile()) {
      throw new MediaStorageError('Không tìm thấy tệp', 404)
    }
    return { absolutePath, size: stat.size }
  } catch (err) {
    if (err instanceof MediaStorageError) throw err
    const code = (err as NodeJS.ErrnoException)?.code
    if (code === 'ENOENT') {
      throw new MediaStorageError('Không tìm thấy tệp', 404)
    }
    throw err
  }
}

/** Read a byte slice `[start, end]` inclusive from a stored media file (for HTTP Range requests). */
export async function readMediaFileSlice(
  relativePath: string,
  start: number,
  end: number,
): Promise<Buffer> {
  const absolutePath = resolveSafeMediaPath(relativePath)
  const length = Math.max(0, end - start + 1)
  const buffer = Buffer.alloc(length)
  const handle = await fs.promises.open(absolutePath, 'r')
  try {
    const { bytesRead } = await handle.read(buffer, 0, length, start)
    return bytesRead === length ? buffer : buffer.subarray(0, bytesRead)
  } finally {
    await handle.close()
  }
}

/** Build the proxied serving URL for a stored relative media path. */
export function buildLocalMediaUrl(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '')
  return `/api/proxy/media/file/${clean}`
}
