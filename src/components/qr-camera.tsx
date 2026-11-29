import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { certificateCodeFromQr } from "@/lib/certificate-links";

export default function QrCamera({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const scanner = useRef<import("qr-scanner").default | null>(null);
  const [active, setActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      scanner.current?.destroy();
      scanner.current = null;
    };
  }, []);

  const stop = () => {
    scanner.current?.stop();
    setActive(false);
  };
  const accept = (text: string) => {
    const code = certificateCodeFromQr(text);
    if (!code) {
      setError("This QR code is not a CertiChain certificate link.");
      return;
    }
    stop();
    setError(null);
    onCode(code);
  };
  const start = async () => {
    setError(null);
    setStarting(true);
    try {
      const { default: QrScanner } = await import("qr-scanner");
      if (!alive.current || !video.current) return;
      scanner.current?.destroy();
      const instance = new QrScanner(video.current, (result) => accept(result.data), {
        preferredCamera: "environment",
        highlightScanRegion: true,
        highlightCodeOutline: true,
      });
      scanner.current = instance;
      await instance.start();
      if (!alive.current) {
        instance.destroy();
        return;
      }
      setActive(true);
    } catch {
      scanner.current?.destroy();
      scanner.current = null;
      if (alive.current)
        setError("Camera unavailable. Allow camera access, or upload a QR photo instead.");
    } finally {
      if (alive.current) setStarting(false);
    }
  };
  const readPhoto = async (file: File) => {
    stop();
    setChecking(true);
    setError(null);
    try {
      const { default: QrScanner } = await import("qr-scanner");
      const result = await QrScanner.scanImage(file, { returnDetailedScanResult: true });
      if (alive.current) accept(result.data);
    } catch {
      if (alive.current) setError("No readable QR code found in this photo.");
    } finally {
      if (alive.current) setChecking(false);
    }
  };

  return (
    <div className="space-y-4 text-center">
      <div className="relative mx-auto aspect-square w-full max-w-72 overflow-hidden rounded-lg bg-ink">
        <video
          ref={video}
          aria-label="Certificate QR camera"
          className="h-full w-full object-cover"
          muted
          playsInline
        />
        {!active && (
          <Camera className="pointer-events-none absolute left-1/2 top-1/2 h-12 w-12 -translate-x-1/2 -translate-y-1/2 text-ink-foreground/50" />
        )}
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Button type="button" onClick={active ? stop : start} disabled={starting || checking}>
          {active ? <CameraOff /> : <Camera />}
          {active ? "Stop camera" : starting ? "Starting camera…" : "Start camera"}
        </Button>
        <Button asChild variant="outline">
          <label className="cursor-pointer">
            <Upload />
            {checking ? "Checking photo…" : "Upload QR photo"}
            <input
              aria-label="Upload QR photo"
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={checking || starting}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void readPhoto(file);
              }}
            />
          </label>
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
