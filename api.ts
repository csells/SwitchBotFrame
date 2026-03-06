import crypto from "crypto";

function generateSignature(
  token: string,
  secret: string,
  t: number,
  nonce: string
) {
  const stringToSign = token + t + nonce;
  return crypto
    .createHmac("sha256", secret)
    .update(stringToSign)
    .digest("base64");
}

async function switchBotRequest(
  endpoint: string,
  method = "GET",
  body: unknown = null
) {
  const token = process.env.SWITCHBOT_TOKEN;
  const secret = process.env.SWITCHBOT_SECRET;
  if (!token || !secret) {
    throw new Error(
      "SWITCHBOT_TOKEN and SWITCHBOT_SECRET must be set in .env"
    );
  }

  const t = Date.now();
  const nonce = crypto.randomUUID();
  const sign = generateSignature(token, secret, t, nonce);

  const headers: Record<string, string> = {
    Authorization: token,
    "Content-Type": "application/json",
    sign,
    nonce,
    t: t.toString(),
  };

  const url = `https://api.switch-bot.com/v1.1${endpoint}`;
  const options: RequestInit = { method, headers };
  if (body) options.body = JSON.stringify(body);

  const res = await fetch(url, options);
  return res.json();
}

async function generateImage(
  prompt: string
): Promise<{ base64: string; mimeType: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY must be set in .env");
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image-preview:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ["IMAGE", "TEXT"] },
      }),
    }
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Google API error ${res.status}: ${err}`);
  }

  const data = await res.json();
  const parts = data.candidates?.[0]?.content?.parts;
  if (!parts) {
    throw new Error(
      "Unexpected Google API response: " + JSON.stringify(data).slice(0, 500)
    );
  }

  for (const part of parts) {
    if (part.inlineData) {
      return {
        base64: part.inlineData.data,
        mimeType: part.inlineData.mimeType,
      };
    }
  }

  throw new Error("Google API returned no image data");
}

async function uploadToImgbb(
  base64: string
): Promise<string> {
  const apiKey = process.env.IMGBB_API_KEY;
  if (!apiKey) {
    throw new Error("IMGBB_API_KEY must be set in .env");
  }

  const form = new URLSearchParams();
  form.append("key", apiKey);
  form.append("image", base64);

  const res = await fetch("https://api.imgbb.com/1/upload", {
    method: "POST",
    body: form,
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`imgbb upload error ${res.status}: ${err}`);
  }

  const data = await res.json();
  if (!data.success || !data.data?.url) {
    throw new Error(
      "imgbb upload failed: " + JSON.stringify(data).slice(0, 500)
    );
  }

  return data.data.url;
}

export default async function handler(c: any) {
  try {
    const { action, deviceId, prompt, style, imageUrl } = await c.req.json();

    // --- Image generation ---
    if (action === "generate" || action === "generateAndUpload") {
      if (!prompt) return c.json({ error: "Missing prompt" }, 400);

      const fullPrompt = `A beautiful ${style || "artistic"} style artwork: ${prompt}. High quality, detailed, suitable for display on a digital art frame.`;
      const { base64, mimeType } = await generateImage(fullPrompt);

      const imageData = `data:${mimeType};base64,${base64}`;

      // Upload to imgbb to get a public URL
      const publicUrl = await uploadToImgbb(base64);

      // If just generating (no frame upload), return the image
      if (action === "generate" || !deviceId) {
        return c.json({ success: true, imageData, publicUrl });
      }

      // Upload to SwitchBot frame
      const result = await switchBotRequest(
        `/devices/${deviceId}/commands`,
        "POST",
        {
          command: "artFrameImageUpload",
          parameter: "url",
          commandType: "command",
          commandData: { url: publicUrl },
        }
      );

      return c.json({
        success: true,
        imageData,
        publicUrl,
        switchBotResult: result,
      });
    }

    // --- SwitchBot device actions ---
    if (action === "getDevices") {
      return c.json(await switchBotRequest("/devices"));
    }

    if (action === "getDeviceStatus") {
      if (!deviceId) return c.json({ error: "Missing deviceId" }, 400);
      return c.json(await switchBotRequest(`/devices/${deviceId}/status`));
    }

    if (action === "artFrameImageUpload") {
      if (!deviceId || !imageUrl)
        return c.json({ error: "Missing deviceId or imageUrl" }, 400);
      return c.json(
        await switchBotRequest(`/devices/${deviceId}/commands`, "POST", {
          command: "artFrameImageUpload",
          parameter: "url",
          commandType: "command",
          commandData: { url: imageUrl },
        })
      );
    }

    // --- Frame control commands ---
    const frameCommands: Record<string, { command: string; parameter: string }> =
      {
        artFramePlay: { command: "artFramePlay", parameter: "default" },
        artFrameNextImage: {
          command: "artFrameNextImage",
          parameter: "default",
        },
        artFramePrevImage: {
          command: "artFramePrevImage",
          parameter: "default",
        },
        artFrameSetBrightness: {
          command: "artFrameSetBrightness",
          parameter: "50",
        },
      };

    if (frameCommands[action]) {
      if (!deviceId) return c.json({ error: "Missing deviceId" }, 400);
      const cmd = frameCommands[action];
      return c.json(
        await switchBotRequest(`/devices/${deviceId}/commands`, "POST", {
          command: cmd.command,
          parameter: cmd.parameter,
          commandType: "command",
        })
      );
    }

    return c.json({ error: `Unknown action: ${action}` }, 400);
  } catch (e: any) {
    console.error("API error:", e);
    return c.json({ error: e.message }, 500);
  }
}
