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
  const [deviceId, setDeviceId] = useState("");
  const [allDevices, setAllDevices] = useState<any[]>([]);
  const [selectedStyle, setSelectedStyle] = useState(STYLES[0].id);
  const [prompt, setPrompt] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [currentImage, setCurrentImage] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    const savedDeviceId = localStorage.getItem("switchbot_deviceId");
    if (savedDeviceId) {
      setDeviceId(savedDeviceId);
      setTimeout(() => getStatus(savedDeviceId), 500);
    }
  }, []);

  const api = async (body: Record<string, unknown>) => {
    const res = await fetch("/api/switchbot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return res.json();
  };

  const findDevices = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api({ action: "getDevices" });
      console.log("findDevices response:", data);
      if (data.body?.deviceList) {
        setAllDevices(data.body.deviceList);
        const frame = data.body.deviceList.find(
          (d: any) =>
            d.deviceType === "AI Art Frame" ||
            d.deviceName?.toLowerCase().includes("frame")
        );
        if (frame) {
          setDeviceId(frame.deviceId);
          localStorage.setItem("switchbot_deviceId", frame.deviceId);
        }
      } else {
        setError(data.error || data.message || JSON.stringify(data));
      }
    } catch (e: any) {
      setError(e.message);
    }
    setLoading(false);
  };

  const getStatus = async (d = deviceId) => {
    if (!d) return;
    setLoading(true);
    try {
      const data = await api({ action: "getDeviceStatus", deviceId: d });
      console.log("Device status:", data);
      if (data.body) {
        const imgUrl =
          data.body.pictureUrl ||
          data.body.imageUrl ||
          data.body.displayUrl ||
          data.body.url;
        if (imgUrl) setCurrentImage(imgUrl);
      }
    } catch (e: any) {
      setError(e.message);
    }
    setLoading(false);
  };

  const nextImage = async () => {
    if (!deviceId) return;
    setLoading(true);
    try {
      await api({ action: "artFrameNextImage", deviceId });
      setTimeout(() => getStatus(), 500);
    } catch (e: any) {
      setError(e.message);
    }
    setLoading(false);
  };

  const prevImage = async () => {
    if (!deviceId) return;
    setLoading(true);
    try {
      await api({ action: "artFramePrevImage", deviceId });
      setTimeout(() => getStatus(), 500);
    } catch (e: any) {
      setError(e.message);
    }
    setLoading(false);
  };

  const generateArt = async () => {
    if (!prompt.trim()) {
      setError("Please enter a description for the image");
      return;
    }

    setGenerating(true);
    setError("");
    setSuccess("");

    try {
      const data = await api({
        action: deviceId ? "generateAndUpload" : "generate",
        deviceId: deviceId || undefined,
        prompt: prompt.trim(),
        style: selectedStyle,
      });
      console.log("generate response:", data);

      if (data.success && data.imageData) {
        setCurrentImage(data.imageData);
        setPrompt("");
        if (data.switchBotResult) {
          setSuccess("Image generated and sent to your frame!");
        } else {
          setSuccess("Image generated!");
        }
      } else {
        setError(data.error || data.message || JSON.stringify(data));
      }
    } catch (e: any) {
      setError(e.message);
    }
    setGenerating(false);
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
    setSuccess("");

    try {
      const data = await api({
        action: "artFrameImageUpload",
        deviceId,
        imageUrl: imageUrl.trim(),
      });

      if (data.statusCode === 100) {
        setSuccess("Image uploaded to frame!");
        setImageUrl("");
        setTimeout(() => getStatus(), 1000);
      } else {
        setError(data.error || data.message || JSON.stringify(data));
      }
    } catch (e: any) {
      setError(e.message);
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

        {success && (
          <div className="bg-green-900/50 border border-green-500 rounded-lg p-4 mb-6">
            {success}
          </div>
        )}

        {/* Current Display / Generated Preview */}
        {currentImage && (
          <div className="bg-zinc-800 rounded-xl p-6 mb-6">
            <h2 className="text-xl font-semibold mb-4">📺 Preview</h2>
            <div className="rounded-lg overflow-hidden bg-black">
              <img
                src={currentImage}
                alt="Current frame"
                className="w-full h-auto"
              />
            </div>
          </div>
        )}

        {/* Device Selection */}
        <div className="bg-zinc-800 rounded-xl p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">📡 Device</h2>
          <div className="flex gap-3 items-end">
            <div className="flex-1">
              {allDevices.length > 0 ? (
                <>
                  <label className="block text-sm text-zinc-400 mb-1">
                    Select Device
                  </label>
                  <select
                    value={deviceId}
                    onChange={(e) => {
                      setDeviceId(e.target.value);
                      localStorage.setItem(
                        "switchbot_deviceId",
                        e.target.value
                      );
                    }}
                    className="w-full bg-zinc-700 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    <option value="">Select your AI Art Frame</option>
                    {allDevices.map((d: any) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.deviceName} ({d.deviceType})
                      </option>
                    ))}
                  </select>
                </>
              ) : deviceId ? (
                <p className="text-zinc-400 text-sm py-2">
                  Using saved device:{" "}
                  <code className="text-zinc-300">{deviceId}</code>
                </p>
              ) : (
                <p className="text-zinc-400 text-sm py-2">
                  Click to discover your SwitchBot devices
                </p>
              )}
            </div>
            <button
              onClick={findDevices}
              disabled={loading}
              className="bg-green-600 hover:bg-green-700 px-4 py-2 rounded-lg transition disabled:opacity-50 whitespace-nowrap"
            >
              {loading ? "Searching..." : "Find My Frame"}
            </button>
          </div>
        </div>

        {/* Controls */}
        {deviceId && (
          <div className="bg-zinc-800 rounded-xl p-6 mb-6">
            <h2 className="text-xl font-semibold mb-4">🎮 Controls</h2>
            <div className="flex gap-3 justify-center">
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
            <label className="block text-sm text-zinc-400 mb-1">
              What do you want to see?
            </label>
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && prompt.trim() && !generating)
                  generateArt();
              }}
              className="w-full bg-zinc-700 rounded-lg px-4 py-2 focus:ring-2 focus:ring-purple-500 outline-none"
              placeholder="A cat sitting on a windowsill..."
            />
          </div>

          <div className="mb-4">
            <label className="block text-sm text-zinc-400 mb-2">
              Choose a style
            </label>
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
            onClick={generateArt}
            disabled={!prompt.trim() || generating}
            className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 px-4 py-3 rounded-lg font-semibold transition disabled:opacity-50"
          >
            {generating
              ? "✨ Generating..."
              : deviceId
                ? "✨ Generate & Send to Frame"
                : "✨ Generate Image"}
          </button>

          <p className="mt-3 text-xs text-zinc-500 text-center">
            ⚠️ Generated images are uploaded to{" "}
            <a
              href="https://imgbb.com"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-zinc-400"
            >
              imgbb.com
            </a>{" "}
            and will be <strong className="text-zinc-400">publicly accessible</strong>.
            Do not generate anything private or sensitive.
          </p>
        </div>

        {/* Manual URL Upload */}
        {deviceId && (
          <div className="bg-zinc-800 rounded-xl p-6 mb-6">
            <h2 className="text-xl font-semibold mb-4">
              🔗 Upload from URL
            </h2>
            <div className="flex gap-3">
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && imageUrl.trim() && !uploading)
                    uploadImage();
                }}
                className="flex-1 bg-zinc-700 rounded-lg px-4 py-2 focus:ring-2 focus:ring-green-500 outline-none"
                placeholder="https://example.com/image.jpg"
              />
              <button
                onClick={uploadImage}
                disabled={uploading || !imageUrl}
                className="bg-green-600 hover:bg-green-700 px-6 py-2 rounded-lg transition disabled:opacity-50"
              >
                {uploading ? "Uploading..." : "Upload"}
              </button>
            </div>
          </div>
        )}

        {/* Help */}
        <div className="text-center text-zinc-500 text-sm">
          <p>
            Credentials are configured in your server's{" "}
            <code className="text-zinc-400">.env</code> file.
          </p>
          <p className="mt-1">
            See{" "}
            <code className="text-zinc-400">.env.example</code> for setup
            instructions.
          </p>
        </div>
      </div>
    </div>
  );
}
