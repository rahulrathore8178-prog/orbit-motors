import fs from 'fs/promises';
import path from 'path';
import { config } from '../../../../config/index.js';

export const UPLOAD_ROOT = path.resolve('uploads');

// Development storage: files go to ./uploads and are served at /uploads/...
export const localProvider = {
  async upload({ buffer, folder, filename }) {
    const dir = path.join(UPLOAD_ROOT, folder);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, filename), buffer);
    const fileId = `${folder}/${filename}`;
    return { fileId, url: `${config.rider.storage.publicBaseUrl}/uploads/${fileId}` };
  },
  async remove(fileId) {
    await fs.rm(path.join(UPLOAD_ROOT, fileId), { force: true });
  },
};
