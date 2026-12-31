/**
 * Get all files from dropped directory entry
 *
 * @param {FileSystemEntry} entry - The dropped file or directory
 * @returns {Promise<File[]>} - The files, also from nested directories
 */
async function readEntry(entry) {
    if (entry.isFile) {
        return [await new Promise((resolve, reject) => entry.file(resolve, reject))]
    }

    // reader returns only part of the directory at once
    const files = []
    const reader = entry.createReader()
    let entries
    do {
        entries = await new Promise((resolve, reject) => reader.readEntries(resolve, reject))
        for (const child of entries) {
            files.push(...await readEntry(child))
        }
    } while (entries.length > 0)
    return files
}

/**
 * Get files dropped to the page
 *
 * @param {DataTransfer} dataTransfer - The data of drop event
 * @returns {Promise<Object>} - The files and name of the dropped folder (null if it is not one folder)
 */
export async function readDroppedFiles(dataTransfer) {
    // entries are available only until the first await
    const entries = Array.from(dataTransfer.items ?? [])
        .map((item) => item.webkitGetAsEntry?.())
        .filter((entry) => entry)
    if (!entries.some((entry) => entry.isDirectory)) {
        return { files: Array.from(dataTransfer.files), folder: null }
    }

    const files = []
    for (const entry of entries) {
        files.push(...await readEntry(entry))
    }
    return { files, folder: entries.length === 1 ? entries[0].name : null }
}

/**
 * Split files to accepted and refused by upload policy
 *
 * @param {File[]} files - The new files
 * @param {File[]} currentFiles - The files already in the list
 * @param {Object} policy - The upload policy from api
 * @returns {Object} - The accepted files and list of reasons why other files were skipped
 */
export function checkFiles(files, currentFiles, policy) {
    const getKey = (file) => [file.name, file.size, file.lastModified].join('/')
    const known = new Set(currentFiles.map(getKey))
    const extensions = policy.ALLOWED_FILE_EXTENSIONS.map((extension) => extension.toLowerCase())
    const accepted = []
    const skipped = { unsupported: 0, large: 0, count: 0 }

    files.forEach((file) => {
        if (!extensions.includes(file.name.split('.').pop().toLowerCase())) {
            skipped.unsupported++
        } else if (file.size > policy.MAX_FILES_SIZE * 1024 ** 3) {
            skipped.large++
        } else if (known.has(getKey(file))) {
            return
        } else if (currentFiles.length + accepted.length >= policy.MAX_FILES_COUNT) {
            skipped.count++
        } else {
            known.add(getKey(file))
            accepted.push(file)
        }
    })

    // build messages for user
    const messages = []
    if (skipped.unsupported > 0) {
        messages.push(`${skipped.unsupported} skipped: unsupported file type`)
    }
    if (skipped.large > 0) {
        messages.push(`${skipped.large} skipped: larger than ${policy.MAX_FILES_SIZE} GB`)
    }
    if (skipped.count > 0) {
        messages.push(`${skipped.count} skipped: maximum is ${policy.MAX_FILES_COUNT} files`)
    }
    return { accepted, messages }
}

/**
 * Format remaining time of upload
 *
 * @param {number} seconds - The remaining seconds
 * @returns {string} - The formatted time
 */
export function formatRemaining(seconds) {
    if (!Number.isFinite(seconds)) {
        return ''
    }
    if (seconds < 60) {
        return `${Math.max(1, Math.ceil(seconds))} s left`
    }
    const minutes = Math.ceil(seconds / 60)
    return minutes < 60 ? `${minutes} min left` : `${Math.floor(minutes / 60)} h ${minutes % 60} min left`
}
