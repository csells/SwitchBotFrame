import "dotenv/config";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { serveStatic } from "@hono/node-server/serve-static";
import handler from "./api";

const app = new Hono();

// API route
app.post("/api/switchbot", (c) => handler(c));

// Serve generated images
app.use("/generated/*", serveStatic({ root: "./" }));

// In production, serve built frontend
app.use("/*", serveStatic({ root: "./dist" }));

const port = parseInt(process.env.PORT || "3001");
console.log(`🖼️  SwitchBot Frame API running on http://localhost:${port}`);
serve({ fetch: app.fetch, port });
