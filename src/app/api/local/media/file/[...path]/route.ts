// GET / HEAD /api/local/media/file/:...path — serves local media with HTTP Range support for HTML5 <audio> seeking
import path from 'path'
import { NextRequest, NextResponse } from 'next/server'
import { requireLocalMode } from '@/lib/api/local-route-helpers'
import {
    MediaStorageError,
    readMediaFileSlice,
    statMediaFile,
} from '@/lib/storage/local-media'

type RouteParams = { params: Promise<{ path: string[] }> }

const EXT_TO_MIME: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.avif': 'image/avif',
    '.webm': 'audio/webm',
    '.mp3': 'audio/mpeg',
    '.m4a': 'audio/mp4',
    '.ogg': 'audio/ogg',
    '.wav': 'audio/wav',
    '.aac': 'audio/aac',
    '.flac': 'audio/flac',
}

function getContentType(filePath: string): string {
    const ext = path.extname(filePath).toLowerCase()
    return EXT_TO_MIME[ext] ?? 'application/octet-stream'
}

function parseByteRange(
    rangeHeader: string,
    totalSize: number,
): { start: number; end: number } | null {
    const match = rangeHeader.match(/^bytes=(\d*)-(\d*)$/i)
    if (!match) return null

    const [, startStr, endStr] = match
    if (startStr === '' && endStr === '') return null

    let start: number
    let end: number

    if (startStr === '') {
        // Suffix byte range: bytes=-500
        const suffixLength = Number(endStr)
        if (!Number.isFinite(suffixLength) || suffixLength <= 0) return null
        start = Math.max(totalSize - suffixLength, 0)
        end = totalSize - 1
    } else {
        start = Number(startStr)
        end = endStr === '' ? totalSize - 1 : Number(endStr)
    }

    if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        start < 0 ||
        start >= totalSize ||
        end < start
    ) {
        return null
    }

    return { start, end: Math.min(end, totalSize - 1) }
}

async function handleMediaServe(req: NextRequest, params: { path: string[] }, headOnly: boolean) {
    const guard = requireLocalMode()
    if (guard) return guard

    try {
        const relativePath = params.path.join('/')
        const { size } = await statMediaFile(relativePath)
        const contentType = getContentType(relativePath)
        const rangeHeader = req.headers.get('range')

        if (rangeHeader) {
            const parsed = parseByteRange(rangeHeader, size)
            if (!parsed) {
                return new NextResponse(null, {
                    status: 416,
                    headers: {
                        'Content-Range': `bytes */${size}`,
                        'Accept-Ranges': 'bytes',
                    },
                })
            }

            const { start, end } = parsed
            const chunkSize = end - start + 1
            const headers = {
                'Content-Type': contentType,
                'Content-Range': `bytes ${start}-${end}/${size}`,
                'Accept-Ranges': 'bytes',
                'Content-Length': String(chunkSize),
                'Cache-Control': 'private, max-age=3600',
            }

            if (headOnly) {
                return new NextResponse(null, { status: 206, headers })
            }

            const slice = await readMediaFileSlice(relativePath, start, end)
            return new NextResponse(new Uint8Array(slice), { status: 206, headers })
        }

        const headers = {
            'Content-Type': contentType,
            'Accept-Ranges': 'bytes',
            'Content-Length': String(size),
            'Cache-Control': 'private, max-age=3600',
        }

        if (headOnly) {
            return new NextResponse(null, { status: 200, headers })
        }

        const data = size > 0 ? await readMediaFileSlice(relativePath, 0, size - 1) : Buffer.alloc(0)
        return new NextResponse(new Uint8Array(data), { status: 200, headers })
    } catch (err) {
        if (err instanceof MediaStorageError) {
            return NextResponse.json({ error: err.message }, { status: err.status })
        }
        const message = err instanceof Error ? err.message : 'Unknown error'
        return NextResponse.json({ error: message }, { status: 500 })
    }
}

export async function GET(req: NextRequest, { params }: RouteParams) {
    return handleMediaServe(req, await params, false)
}

export async function HEAD(req: NextRequest, { params }: RouteParams) {
    return handleMediaServe(req, await params, true)
}
