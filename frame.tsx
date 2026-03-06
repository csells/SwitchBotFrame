import { useState, useEffect } from "react";

const STYLES = [
  { id: "cyberpunk", name: "🌃 Cyberpunk", desc: "Neon lights, futuristic cityscapes" },
  { id: "pretty", name: "✨ Pretty", desc: "Soft, aesthetic, beautiful" },
  { id: "love", name: "💕 Love", desc: "Romantic, heartwarming" },
  { id: "serious", name: "🎭 Serious", desc: "Dramatic, profound, moody" },
  { id: "vaporwave", name: "🟣 Vaporwave", desc: "Retro-futuristic, pink and purple" },
  { id: "steampunk", name: "⚙️ Steampunk", desc: "Victorian industrial, brass gears" },
  { id: "fantasy", name: "🐉 Fantasy", desc: "Magical, mystical, enchanting" },
  { id: "minimalist", name: "◻️ Minimalist", desc: "Clean, simple, modern" },
  { id: "watercolor", name: "🎨 Watercolor", desc: "Soft, artistic, painterly" },
  { id: "abstract", name: "🔷 Abstract", desc: "Bold colors, geometric shapes" },
];

export default function SwitchBotFrame() {
  const [token, setToken] = useState("");
  const [secret, setSecret] = useState("");
  const [deviceId, setDeviceId] = useState("");
  const [allDevices, setAllDevices] = useState([]);
  const [selectedStyle, setSelectedStyle] = useState(STYLES[0].id);
  const [prompt, setPrompt] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [currentImage, setCurrentImage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    const savedToken = localStorage.getItem("switchbot_token");
    const savedSecret = localStorage.getItem("switchbot_secret");
    const savedDeviceId = localStorage.getItem("switchbot_deviceId");
    if (savedToken) setToken(savedToken);
    if (savedSecret) setSecret(savedSecret);
    if (savedDeviceId) {
      setDeviceId(savedDeviceId);
      // Auto-fetch current image on load
      setTimeout(() => getStatus(savedToken, savedSecret, savedDeviceId), 500);
    }
  }, []);

  const saveCredentials = () => {
    localStorage.setItem("switchbot_token", token);
    localStorage.setItem("switchbot_secret", secret);
    if (deviceId) localStorage.setItem("switchbot_deviceId", deviceId);
  };

  const findDevices = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/switchbot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "getDevices", token, secret }),
      });
      const data = await res.json();
      console.log("findDevices response:", data);
      if (data.body && data.body.deviceList) {
        setAllDevices(data.body.deviceList);
        const frame = data.body.deviceList.find(
          (d) => d.deviceType === "AI Art Frame" || d.deviceName.toLowerCase().includes("frame")
        );
        if (frame) setDeviceId(frame.deviceId);
      } else {
        setError(`Error: ${data.error || data.message || JSON.stringify(data)}`);
      }
    } catch (e) {
      setError(`Error: ${e.message}`);
    }
    setLoading(false);
  };

  const getStatus = async (t = token, s = secret, d = deviceId) => {
    if (!d) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/switchbot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "getDeviceStatus", token: t, secret: s, deviceId: d }),
      });
      const data = await res.json();
      console.log("Device status:", data);
      
      if (data.body) {
        // AI Art Frame returns the current image URL in different fields
        const imgUrl = data.body.pictureUrl || data.body.imageUrl || data.body.displayUrl || data.body.url;
        if (imgUrl) {
          setCurrentImage(imgUrl);
        }
      }
    } catch (e) {
      setError(`Error: ${e.message}`);
    }
    setLoading(false);
  };

  const nextImage = async () => {
    if (!deviceId) return;
    setLoading(true);
    try {
      await fetch("/api/switchbot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "artFrameNextImage", token, secret, deviceId }),
      });
      setTimeout(() => getStatus(), 500);
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  };

  const prevImage = async () => {
    if (!deviceId) return;
    setLoading(true);
    try {
      await fetch("/api/switchbot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "artFramePrevImage", token, secret, deviceId }),
      });
      setTimeout(() => getStatus(), 500);
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  };

  const uploadImage = async () => {
    if (!imageUrl.trim()) {
      setError("Please enter an image URL");
      return;
    }
    if (!deviceId) {
      setError("Please select your AI Art Frame first");
      return;
    }

    setUploading(true);
    setError("");

    try {
      const res = await fetch("/api/switchbot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "artFrameImageUpload",
          token,
          secret,
          deviceId,
          imageUrl: imageUrl.trim(),
        }),
      });
      const data = await res.json();
      
      if (data.statusCode === 100) {
        setError("");
        setImageUrl("");
        setTimeout(() => getStatus(), 1000);
      } else if (data.error) {
        setError(data.error);
      } else {
        setError(JSON.stringify(data));
      }
    } catch (e) {
      setError(`Error: ${e.message}`);
    }
    setUploading(false);
  };

  return (
    <div className="min-h-screen bg-zinc-900 text-white p-4 md:p-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold mb-6 flex items-center gap-3">
          <span>🖼️</span> SwitchBot AI Art Frame
        </h1>

        {error && (
          <div className="bg-red-900/50 border border-red-500 rounded-lg p-4 mb-6">
            {error}
          </div>
        )}

        {/* Current Display */}
        {currentImage && (
          <div className="bg-zinc-800 rounded-xl p-6 mb-6">
            <h2 className="text-xl font-semibold mb-4">📺 Currently Displaying</h2>
            <div className="rounded-lg overflow-hidden bg-black">
              <img src={currentImage} alt="Current frame" className="w-full h-auto" />
            </div>
          </div>
        )}

        {/* Credentials Section */}
        <div className="bg-zinc-800 rounded-xl p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">🔐 Credentials</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-zinc-400 mb-1">Token</label>
              <input
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="w-full bg-zinc-700 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="Enter your SwitchBot token"
              />
            </div>
            <div>
              <label className="block text-sm text-zinc-400 mb-1">Secret Key</label>
              <input
                type="password"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                className="w-full bg-zinc-700 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="Enter your SwitchBot secret"
              />
            </div>
            <div className="flex gap-3">
              <button
                onClick={saveCredentials}
                className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg transition"
              >
                Save Credentials
              </button>
              <button
                onClick={findDevices}
                disabled={!token || !secret || loading}
                className="bg-green-600 hover:bg-green-700 px-4 py-2 rounded-lg transition disabled:opacity-50"
              >
                {loading ? "Loading..." : "Find My AI Art Frame"}
              </button>
            </div>
          </div>

          {allDevices.length > 0 && (
            <div className="mt-4">
              <label className="block text-sm text-zinc-400 mb-1">Select Device</label>
              <select
                value={deviceId}
                onChange={(e) => {
                  setDeviceId(e.target.value);
                  localStorage.setItem("switchbot_deviceId", e.target.value);
                }}
                className="w-full bg-zinc-700 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="">Select your AI Art Frame</option>
                {allDevices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.deviceName} ({d.deviceType})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Controls */}
        {deviceId && (
          <div className="bg-zinc-800 rounded-xl p-6 mb-6">
            <h2 className="text-xl font-semibold mb-4">🎮 Controls</h2>
            <div className="flex gap-3 justify-center mb-4">
              <button
                onClick={prevImage}
                disabled={loading}
                className="bg-zinc-700 hover:bg-zinc-600 px-6 py-3 rounded-lg transition disabled:opacity-50"
              >
                ◀ Previous
              </button>
              <button
                onClick={() => getStatus()}
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-700 px-6 py-3 rounded-lg transition disabled:opacity-50"
              >
                {loading ? "Loading..." : "🔄 Refresh"}
              </button>
              <button
                onClick={nextImage}
                disabled={loading}
                className="bg-zinc-700 hover:bg-zinc-600 px-6 py-3 rounded-lg transition disabled:opacity-50"
              >
                Next ▶
              </button>
            </div>
          </div>
        )}

        {/* AI Generation Section */}
        <div className="bg-zinc-800 rounded-xl p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">🎨 Generate AI Art</h2>
          
          <div className="mb-4">
            <label className="block text-sm text-zinc-400 mb-1">What do you want to see?</label>
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full bg-zinc-700 rounded-lg px-4 py-2 focus:ring-2 focus:ring-purple-500 outline-none"
              placeholder="A cat sitting on a windowsill..."
            />
          </div>

          <div className="mb-4">
            <label className="block text-sm text-zinc-400 mb-2">Choose a style</label>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {STYLES.map((style) => (
                <button
                  key={style.id}
                  onClick={() => setSelectedStyle(style.id)}
                  className={`p-3 rounded-lg text-left transition ${
                    selectedStyle === style.id
                      ? "bg-purple-600 ring-2 ring-purple-400"
                      : "bg-zinc-700 hover:bg-zinc-600"
                  }`}
                >
                  <div className="font-medium">{style.name}</div>
                  <div className="text-xs text-zinc-400">{style.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={async () => {
              if (!prompt.trim()) {
                setError("Please enter a description for the image");
                return;
              }
              if (!deviceId) {
                setError("Please find your AI Art Frame first");
                return;
              }
              setGenerating(true);
              setError("");
              try {
                const res = await fetch("/api/switchbot", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "generateAndUpload",
                    token,
                    secret,
                    deviceId,
                    prompt: prompt.trim(),
                    style: selectedStyle,
                  }),
                });
                const data = await res.json();
                console.log("generateAndUpload response:", data);
                if (data.success && data.imageUrl) {
                  setCurrentImage(data.imageUrl);
                  setPrompt("");
                } else {
                  setError(data.error || data.message || JSON.stringify(data));
                }
              } catch (e) {
                setError(`Error: ${e.message}`);
              }
              setGenerating(false);
            }}
            disabled={!deviceId || !prompt.trim() || generating}
            className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 px-4 py-3 rounded-lg font-semibold transition disabled:opacity-50"
          >
            {generating ? "✨ Generating..." : "✨ Generate with Zo & Upload"}
          </button>
        </div>

        {/* Manual URL Upload */}
        <div className="bg-zinc-800 rounded-xl p-6">
          <h2 className="text-xl font-semibold mb-4">🔗 Or Upload from URL</h2>
          <div className="flex gap-3">
            <input
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className="flex-1 bg-zinc-700 rounded-lg px-4 py-2 focus:ring-2 focus:ring-green-500 outline-none"
              placeholder="https://example.com/image.jpg"
            />
            <button
              onClick={uploadImage}
              disabled={uploading || !deviceId || !imageUrl}
              className="bg-green-600 hover:bg-green-700 px-6 py-2 rounded-lg transition disabled:opacity-50"
            >
              {uploading ? "Uploading..." : "Upload"}
            </button>
          </div>
        </div>

        {/* Help */}
        <div className="mt-6 text-center text-zinc-500 text-sm">
          <p>Need help getting your credentials?</p>
          <ol className="mt-2 text-left bg-zinc-800/50 rounded-lg p-4">
            <li>1. Open the SwitchBot app</li>
            <li>2. Go to Profile → Preferences → App Version</li>
            <li>3. Tap version number 10 times to enable Developer Options</li>
            <li>4. Copy your Token and Secret Key</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
