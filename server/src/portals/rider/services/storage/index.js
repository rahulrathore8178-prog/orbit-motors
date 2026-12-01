import { config } from '../../../../config/index.js';
import { googleDriveProvider } from './googleDriveProvider.js';
import { localProvider } from './localProvider.js';

// Contract for every provider:
//   upload({ buffer, mimeType, folder, filename }) -> { url, fileId }
//   remove(fileId)
const providers = { local: localProvider, gdrive: googleDriveProvider };

if (!providers[config.rider.storage.provider]) {
  throw new Error(`Unknown STORAGE_PROVIDER "${config.rider.storage.provider}". Use: ${Object.keys(providers).join(', ')}`);
}

export const storage = providers[config.rider.storage.provider];
