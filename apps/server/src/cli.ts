import { createStudioServer } from "./index.js";

const host = process.env.OMNI_STUDIO_HOST ?? "0.0.0.0";
const port = Number.parseInt(process.env.OMNI_STUDIO_PORT ?? "8799", 10);

const { app } = await createStudioServer();
await app.listen({ host, port });
console.log(`✦ Codex Omni Studio & Plugin Marketplace running at http://${host}:${port}`);
