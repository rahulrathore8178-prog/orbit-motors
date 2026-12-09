import { Readable } from 'node:stream';
import { google } from 'googleapis';
import { config } from '../../../../config/index.js';

const ROOT_FOLDER = 'orbit-motors';
const FOLDER_TYPE = 'application/vnd.google-apps.folder';

const auth = new google.auth.OAuth2(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET);
auth.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN });
export const drive = google.drive({ version: 'v3', auth });

// Remembers folder ids, so parallel uploads don't create the same folder twice.
const folders = new Map();

const findOrCreate = async (name, parent) => {
  const safe = name.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const { data } = await drive.files.list({
    q: `name='${safe}' and mimeType='${FOLDER_TYPE}' and '${parent}' in parents and trashed=false`,
    fields: 'files(id)',
  });
  if (data.files.length) return data.files[0].id;
  const created = await drive.files.create({
    requestBody: { name, mimeType: FOLDER_TYPE, parents: [parent] },
    fields: 'id',
  });
  return created.data.id;
};

// "a/b" -> orbit-motors/a/b, creating whatever is missing.
const folderId = async (path) => {
  let parent = 'root';
  let key = '';
  for (const name of [ROOT_FOLDER, ...path.split('/').filter(Boolean)]) {
    key += `/${name}`;
    if (!folders.has(key)) {
      const pending = findOrCreate(name, parent);
      folders.set(key, pending);
      pending.catch(() => folders.delete(key));
    }
    parent = await folders.get(key);
  }
  return parent;
};

export const googleDriveProvider = {
  async upload({ buffer, mimeType, folder, filename }) {
    const send = async () =>
      drive.files.create({
        requestBody: {
          name: filename,
          parents: [await folderId(folder)],
          appProperties: { app: ROOT_FOLDER }, // marks files the media route may serve
        },
        media: { mimeType, body: Readable.from(buffer) },
        fields: 'id',
      });

    let res;
    try {
      res = await send();
    } catch (err) {
      if (err.code !== 404) throw err;
      folders.clear(); // a folder was deleted in Drive: recreate and retry once
      res = await send();
    }
    const { id } = res.data;
    return { fileId: id, url: `${config.rider.storage.publicBaseUrl}/api/media/${id}` };
  },

  async remove(fileId) {
    await drive.files.delete({ fileId });
  },
};