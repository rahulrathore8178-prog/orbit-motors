import { useRef, useState } from 'react'
import { Camera } from 'lucide-react'
import { useRider } from './RiderAuth'
import { riderApi } from './riderApi'
import { Avatar, Card, Notice, Spinner } from './riderUi'

const SIZE = 640

// Centre-crops to a small square JPEG so large camera photos upload quickly.
async function squareJpeg(file) {
    const image = await createImageBitmap(file)
    const side = Math.min(image.width, image.height)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = Math.min(SIZE, side)
    canvas.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height)
    return new Promise((resolve, reject) =>
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not read that photo'))), 'image/jpeg', 0.85),
    )
}

export default function ProfilePhoto() {
    const { serviceman, setServiceman } = useRider()
    const input = useRef(null)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    const run = async (action) => {
        setBusy(true)
        setError('')
        try {
            setServiceman((await action()).serviceman)
        } catch (err) {
            setError(err.message)
        } finally {
            setBusy(false)
        }
    }

    const pick = (e) => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (!file) return
        run(async () => {
            const form = new FormData()
            form.append('photo', await squareJpeg(file), 'profile.jpg')
            return riderApi.uploadProfilePhoto(form)
        })
    }

    return (
        <Card className="flex flex-col items-center text-center">
            <div className="relative">
                <Avatar src={serviceman.photoUrl} name={serviceman.name} className="h-28 w-28 text-3xl ring-4 ring-teal-brand/25" />
                {busy && <div className="absolute inset-0 grid place-items-center rounded-full bg-black/60 text-teal-brand"><Spinner className="h-7 w-7" /></div>}
                <button
                    type="button"
                    disabled={busy}
                    onClick={() => input.current?.click()}
                    aria-label={serviceman.photoUrl ? 'Change photo' : 'Add photo'}
                    className="absolute -bottom-1 -right-1 grid h-11 w-11 place-items-center rounded-full bg-teal-brand text-black shadow-lg transition hover:brightness-110 disabled:opacity-50"
                >
                    <Camera className="h-5 w-5" />
                </button>
            </div>
            <h2 className="mt-4 text-xl font-extrabold">{serviceman.name}</h2>
            <p className="font-mono text-sm text-teal-brand">{serviceman.staffId}</p>
            <p className="mt-2 text-xs text-ink/50">Customers will see your name and photo.</p>
            {serviceman.photoUrl && (
                <button type="button" disabled={busy} onClick={() => run(riderApi.removeProfilePhoto)} className="mt-2 min-h-10 text-sm font-semibold text-red-300 hover:underline">
                    Remove photo
                </button>
            )}
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pick} />
            <Notice>{error}</Notice>
        </Card>
    )
}