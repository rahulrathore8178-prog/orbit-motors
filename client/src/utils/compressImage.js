const MAX_SIDE = 1600
const TARGET_BYTES = 300 * 1024
const QUALITIES = [0.82, 0.72, 0.62, 0.52]

const loadImage = (file) =>
    new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file)
        const img = new Image()
        img.onload = () => {
            URL.revokeObjectURL(url)
            resolve(img)
        }
        img.onerror = () => {
            URL.revokeObjectURL(url)
            reject(new Error('Could not read that photo. Please take it again.'))
        }
        img.src = url
    })

const toJpeg = (canvas, quality) =>
    new Promise((resolve, reject) =>
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not compress that photo.'))), 'image/jpeg', quality),
    )

/** Resizes to at most 1600px and re-encodes as JPEG, aiming for about 300 KB. */
export async function compressImage(file) {
    const img = await loadImage(file)
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

    let blob
    for (const quality of QUALITIES) {
        blob = await toJpeg(canvas, quality)
        if (blob.size <= TARGET_BYTES) break
    }
    canvas.width = canvas.height = 0 // frees memory on phones
    return blob
}