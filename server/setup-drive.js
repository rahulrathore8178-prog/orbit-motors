import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { google } from "googleapis";

const client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    "http://localhost:5000/oauth2callback"
);

console.log("\n1. Open this URL and allow access:\n\n" + client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: ["https://www.googleapis.com/auth/drive.file"],
}));
console.log('\n2. The browser will then say "This site can\'t be reached". That is expected.');

const rl = createInterface({ input: process.stdin, output: process.stdout });
const pasted = await rl.question("3. Copy the full address from the address bar, paste it here and press Enter:\n");
rl.close();

const code = new URL(pasted.trim()).searchParams.get("code");
const { tokens } = await client.getToken(code);
client.setCredentials(tokens);
console.log("\nGOOGLE_REFRESH_TOKEN=" + tokens.refresh_token);

if (!process.env.DRIVE_FOLDER_ID) {
    const drive = google.drive({ version: "v3", auth: client });
    const folder = await drive.files.create({
        requestBody: { name: "orbit-motors-media", mimeType: "application/vnd.google-apps.folder" },
        fields: "id",
    });
    console.log("DRIVE_FOLDER_ID=" + folder.data.id);
}