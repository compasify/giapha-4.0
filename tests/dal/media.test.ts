// Test cho Local Media Storage & Media Local DAL
import fs from 'fs'
import os from 'os'
import path from 'path'
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import {
    saveMediaFile,
    resolveSafeMediaPath,
    readMediaFileSlice,
    statMediaFile,
    MAX_IMAGE_BYTES,
} from '@/lib/storage/local-media'
import { mediaLocalDal } from '@/lib/dal/local/media-local-dal'
import { cleanDatabase, seedLineage, seedPerson } from '../helpers'

describe('local-media storage & mediaLocalDal', () => {
    let tmpMediaDir: string
    let lineageId: number
    let personId: number

    beforeEach(async () => {
        await cleanDatabase()
        tmpMediaDir = fs.mkdtempSync(path.join(os.tmpdir(), 'giapha-media-test-'))
        process.env.MEDIA_STORAGE_DIR = tmpMediaDir
        const lineage = await seedLineage('Họ Vũ Media')
        lineageId = lineage.id
        const person = await seedPerson(lineageId, { ten: 'Ông Nội' })
        personId = person.id
    })

    afterEach(() => {
        delete process.env.MEDIA_STORAGE_DIR
        fs.rmSync(tmpMediaDir, { recursive: true, force: true })
    })

    it('chặn path traversal và MIME không hợp lệ', async () => {
        expect(() => resolveSafeMediaPath('../etc/passwd')).toThrow()
        expect(() => resolveSafeMediaPath('/etc/passwd')).toThrow()
        expect(() => resolveSafeMediaPath('1/../../secret')).toThrow()
        expect(() => resolveSafeMediaPath('1/file\0.png')).toThrow()

        await expect(
            saveMediaFile({
                lineageId,
                buffer: Buffer.from('hello'),
                mimeType: 'application/x-msdownload',
                originalFilename: 'evil.exe',
            }),
        ).rejects.toThrow(/không được hỗ trợ/)

        // Rejects oversized image (>10MB)
        await expect(
            saveMediaFile({
                lineageId,
                buffer: Buffer.alloc(MAX_IMAGE_BYTES + 1),
                mimeType: 'image/png',
            }),
        ).rejects.toThrow(/vượt quá giới hạn/)
    })

    it('lưu audio WebM (có codecs param), đọc Range slice và xóa file vật lý khi xóa DB record', async () => {
        const audioBytes = Buffer.from('0123456789abcdef-audio-sample')
        const saved = await saveMediaFile({
            lineageId,
            buffer: audioBytes,
            mimeType: 'audio/webm;codecs=opus',
            originalFilename: 'ky-uc.webm',
        })

        expect(saved.mediaType).toBe('audio')
        expect(saved.mimeType).toBe('audio/webm')
        expect(saved.relativePath.startsWith(`${lineageId}/`)).toBe(true)

        const stat = await statMediaFile(saved.relativePath)
        expect(stat.size).toBe(audioBytes.byteLength)

        const slice = await readMediaFileSlice(saved.relativePath, 0, 9)
        expect(slice.toString('utf-8')).toBe('0123456789')

        const record = await mediaLocalDal.create({
            lineage_id: lineageId,
            mediable_type: 'Person',
            mediable_id: personId,
            media_type: saved.mediaType,
            title: 'Lời kể của ông nội',
            description: 'Ghi âm dịp Tết 2026',
            file_path: saved.relativePath,
            original_filename: saved.originalFilename,
            mime_type: saved.mimeType,
            file_size_bytes: saved.fileSizeBytes,
            duration_seconds: 42.5,
            privacy_level: 'members_only',
            speaker_name: 'Cụ Nguyễn Văn A',
            recorded_at: '2026-02-01',
            transcript: 'Ngày xưa dòng họ ta...',
        })

        expect(record.file_url).toBe(`/api/proxy/media/file/${saved.relativePath}`)
        expect(record.privacy_level).toBe('members_only')
        expect(record.duration_seconds).toBe(42.5)
        expect(record.speaker_name).toBe('Cụ Nguyễn Văn A')

        const byLineage = await mediaLocalDal.listByLineage(lineageId, { media_type: 'audio' })
        expect(byLineage).toHaveLength(1)

        const byPerson = await mediaLocalDal.listByPerson(personId)
        expect(byPerson).toHaveLength(1)

        const updated = await mediaLocalDal.update(record.id, {
            title: 'Lời kể ông nội (đã biên tập)',
            privacy_level: 'editors_only',
        })
        expect(updated.title).toBe('Lời kể ông nội (đã biên tập)')
        expect(updated.privacy_level).toBe('editors_only')

        // Delete removes both DB row and file on disk
        await mediaLocalDal.delete(record.id)
        expect(fs.existsSync(saved.absolutePath)).toBe(false)
        await expect(mediaLocalDal.get(record.id)).rejects.toThrow()
    })
})
