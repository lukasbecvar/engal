import { describe, expect, it } from 'vitest'

// engal utils
import { checkFiles, formatRemaining, readDroppedFiles } from '../../src/util/UploadUtils'

const policy = { ALLOWED_FILE_EXTENSIONS: ['jpg', 'MP4'], MAX_FILES_SIZE: '1', MAX_FILES_COUNT: '2' }
const createFile = (name, size = 1) => ({ name, size, lastModified: 0 })

describe('UploadUtils', () => {
    it('accepts valid files and explains skipped ones', () => {
        const files = ['a.JPG', 'notes.txt', 'b.mp4', 'a.JPG', 'c.jpg'].map((name) => createFile(name))
        const { accepted, messages } = checkFiles([...files, createFile('big.jpg', 2 * 1024 ** 3)], [], policy)
        expect(accepted.map((file) => file.name)).toEqual(['a.JPG', 'b.mp4'])
        expect(messages).toEqual([
            '1 skipped: unsupported file type',
            '1 skipped: larger than 1 GB',
            '1 skipped: maximum is 2 files'
        ])
    })

    it('reads nested folders by parts', async () => {
        const fileEntry = (name) => ({ isFile: true, name, file: (resolve) => resolve(createFile(name)) })
        const folderEntry = (name, ...parts) => ({
            isDirectory: true,
            name,
            createReader: () => ({ readEntries: (resolve) => resolve(parts.shift() ?? []) })
        })
        const folder = folderEntry('Alps', [fileEntry('1.jpg')], [folderEntry('day 2', [fileEntry('2.jpg')])])
        const result = await readDroppedFiles({ items: [{ webkitGetAsEntry: () => folder }], files: [] })
        expect(result.folder).toBe('Alps')
        expect(result.files.map((file) => file.name)).toEqual(['1.jpg', '2.jpg'])
    })

    it('formats remaining time', () => {
        expect(formatRemaining(Infinity)).toBe('')
        expect(formatRemaining(12.3)).toBe('13 s left')
        expect(formatRemaining(61)).toBe('2 min left')
        expect(formatRemaining(3720)).toBe('1 h 2 min left')
    })
})
