import { Readable } from 'node:stream';
import { google } from 'googleapis';
import { ApiError } from '../../utils/ApiError.js';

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

// Turns Google's errors into a message that says what to fix. Full detail goes to the server log.
const driveError = (err) => {
  const data = err.response?.data;
  const text = `${JSON.stringify(data ?? '')} ${err.message}`;
  console.error('[drive] upload failed:', err.status ?? err.code ?? '', text);

  let hint = 'Please try again.';
  if (/invalid_grant/i.test(text)) hint = 'The Drive login has expired (invalid_grant). Tell your manager.';
  else if (/invalid_client|unauthorized_client/i.test(text)) hint = 'Drive client id or secret does not match the token.';
  else if (/has not been used|is disabled|accessNotConfigured/i.test(text)) hint = 'Google Drive API is not enabled.';
  else if (/quota/i.test(text)) hint = 'Drive storage or quota is full.';
  return new ApiError(502, `Photo storage failed. ${hint}`);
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

    try {
      let res;
      try {
        res = await send();
      } catch (err) {
        if (Number(err.status ?? err.code) !== 404) throw err;
        folders.clear(); // a folder was deleted in Drive: recreate and retry once
        res = await send();
      }
      const { id } = res.data;
      return { fileId: id, url: `/api/media/${id}` };
    } catch (err) {
      throw driveError(err);
    }
  },

  async remove(fileId) {
    await drive.files.delete({ fileId });
  },
};