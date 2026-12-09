import 'dotenv/config'
import { Readable } from 'node:stream'
import { google } from 'googleapis'

const auth = new google.auth.OAuth2(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET)
auth.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN })
const drive = google.drive({ version: 'v3', auth })
const folderId = process.env.DRIVE_FOLDER_ID

export async function uploadImage(file) {
    const { data } = await drive.files.create({
        requestBody: { name: file.originalname, parents: [folderId] },
        media: { mimeType: file.mimetype, body: Readable.from(file.buffer) },
        fields: 'id'
    })
    return data.id
}

export async function getImage(fileId) {
    const { data: meta } = await drive.files.get({ fileId, fields: 'mimeType,parents' })
    if (!meta.parents?.includes(folderId)) return null
    const { data: stream } = await drive.files.get({ fileId, alt: 'media' }, { responseType: 'stream' })
    return { mimeType: meta.mimeType, stream }
}