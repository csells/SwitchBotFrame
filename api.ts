import crypto from "crypto";
import https from "https";

function generateSignature(token, secret, t, nonce) {
  const stringToSign = token + t + nonce;
  const signature = crypto
    .createHmac("sha256", secret)
    .update(stringToSign)
    .digest("base64");
  return signature;
}

async function switchBotRequest(token, secret, endpoint, method = "GET", body = null) {
  const t = Date.now();
  const nonce = crypto.randomUUID();
  const sign = generateSignature(token, secret, t, nonce);

  const headers = {
    Authorization: token,
    "Content-Type": "application/json",
    sign: sign,
    nonce: nonce,
    t: t.toString(),
  };

  const url = `https://api.switch-bot.com/v1.1${endpoint}`;
  
  const options = { method, headers };
  if (body) options.body = JSON.stringify(body);

  const res = await fetch(url, options);
  return res.json();
}

function callZoApi(prompt) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify({
      input: prompt,
      model_name: "vercel:minimax/minimax-m2.5"
    });
    
    const req = https.request({
      hostname: "api.zo.computer",
      path: "/zo/ask",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": data.length,
        "Authorization": `Bearer ${process.env.ZO_API_KEY}`
      }
    }, (res) => {
      let body = "";
      res.on("data", chunk => body += chunk);
      res.on("end", () => resolve(body));
    });
    
    req.on("error", reject);
    req.write(data);
    req.end();
  });
}

export default async function handler(c) {
  try {
    const { action, token, secret, prompt, style, deviceId, imageUrl } = await c.req.json();

    if (!token || !secret) {
      return c.json({ error: "Missing token or secret" }, 400);
    }

    if (action === "generateAndUpload" && prompt && deviceId) {
      // Generate image using Zo's image generation
      const fullPrompt = `A beautiful ${style} style artwork: ${prompt}. High quality, detailed, suitable for display on a digital art frame.`;
      
      // Call our own image generation endpoint
      const generateReq = await fetch("https://api.zo.computer/v1/images/generations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.ZO_API_KEY}`
        },
        body: JSON.stringify({
          prompt: fullPrompt,
          model: "black-forest-labs/flux-pro"
        })
      });
      
      const generateData = await generateReq.json();
      
      if (generateData.data && generateData.data[0] && generateData.data[0].url) {
        const imageUrl = generateData.data[0].url;
        
        // Upload to SwitchBot
        const result = await switchBotRequest(token, secret, `/devices/${deviceId}/commands`, "POST", {
          command: "artFrameImageUpload",
          parameter: "url",
          commandType: "command",
          commandData: { url: imageUrl }
        });
        
        return c.json({ success: true, imageUrl, switchBotResult: result });
      }
      
      return c.json({ error: "Failed to generate image", details: generateData }, 500);
    }

    if (action === "getDevices") {
      const data = await switchBotRequest(token, secret, "/devices");
      return c.json(data);
    } else if (action === "getDeviceStatus") {
      const data = await switchBotRequest(token, secret, `/devices/${deviceId}/status`);
      return c.json(data);
    } else if (action === "artFrameImageUpload") {
      const data = await switchBotRequest(token, secret, `/devices/${deviceId}/commands`, "POST", {
        command: "artFrameImageUpload",
        parameter: "url",
        commandType: "command",
        commandData: { url: imageUrl }
      });
      return c.json(data);
    } else if (action === "artFramePlay") {
      const data = await switchBotRequest(token, secret, `/devices/${deviceId}/commands`, "POST", {
        command: "artFramePlay",
        parameter: "default",
        commandType: "command"
      });
      return c.json(data);
    } else if (action === "artFrameNextImage") {
      const data = await switchBotRequest(token, secret, `/devices/${deviceId}/commands`, "POST", {
        command: "artFrameNextImage",
        parameter: "default",
        commandType: "command"
      });
      return c.json(data);
    } else if (action === "artFramePrevImage") {
      const data = await switchBotRequest(token, secret, `/devices/${deviceId}/commands`, "POST", {
        command: "artFramePrevImage",
        parameter: "default",
        commandType: "command"
      });
      return c.json(data);
    } else if (action === "artFrameSetBrightness") {
      const data = await switchBotRequest(token, secret, `/devices/${deviceId}/commands`, "POST", {
        command: "artFrameSetBrightness",
        parameter: "50",
        commandType: "command"
      });
      return c.json(data);
    }

    return c.json({ error: `Unknown action: ${action}` }, 400);
  } catch (e) {
    return c.json({ error: e.message }, 500);
  }
}
