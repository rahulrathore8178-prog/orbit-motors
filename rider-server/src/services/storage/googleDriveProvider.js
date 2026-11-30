import { ApiError } from '../../utils/ApiError.js';

// PLACEHOLDER - implement when you connect Google Drive.
// Suggested plan:
//   1. Create a Google Cloud service account, share one Drive folder with its email.
//   2. npm i googleapis, authenticate with the service account.
//   3. upload(): find/create a sub-folder named after `folder` (the job code),
//      create the file from `buffer`, return { fileId: file.id, url: <viewable link> }.
//   4. remove(): drive.files.delete({ fileId }).
// Keep the same two function signatures and nothing else in the app changes.
export const googleDriveProvider = {
  async upload() {
    throw new ApiError(501, 'Google Drive storage is not connected yet');
  },
  async remove() {},
};
