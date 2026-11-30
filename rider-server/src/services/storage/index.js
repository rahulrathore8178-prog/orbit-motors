import { env } from '../../config/env.js';
import { googleDriveProvider } from './googleDriveProvider.js';
import { localProvider } from './localProvider.js';

// Contract for every provider:
//   upload({ buffer, mimeType, folder, filename }) -> { url, fileId }
//   remove(fileId)
const providers = { local: localProvider, gdrive: googleDriveProvider };

if (!providers[env.storage.provider]) {
  throw new Error(`Unknown STORAGE_PROVIDER "${env.storage.provider}". Use: ${Object.keys(providers).join(', ')}`);
}

export const storage = providers[env.storage.provider];
