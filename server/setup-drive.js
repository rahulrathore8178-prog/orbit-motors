import "dotenv/config";
import http from "node:http";
import { google } from "googleapis";

const client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    "http://localhost:4000/oauth2callback"
);

console.log("Open this URL:\n", client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: ["https://www.googleapis.com/auth/drive.file"],
}));

const server = http.createServer(async (req, res) => {
    const code = new URL(req.url, "http://localhost:4000").searchParams.get("code");
    if (!code) return res.end();
    const { tokens } = await client.getToken(code);
    client.setCredentials(tokens);
    const drive = google.drive({ version: "v3", auth: client });
    const folder = await drive.files.create({
        requestBody: { name: "orbit-motors-media", mimeType: "application/vnd.google-apps.folder" },
        fields: "id",
    });
    console.log("GOOGLE_REFRESH_TOKEN=" + tokens.refresh_token);
    console.log("DRIVE_FOLDER_ID=" + folder.data.id);
    res.end("Done. Check your terminal.");
    server.close();
}).listen(5000);