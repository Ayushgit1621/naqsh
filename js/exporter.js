export function downloadCanvasPng(canvas, colorMode) {
  const link = document.createElement("a");
  link.download = `naqsh-${colorMode}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export function downloadTextGrid(lines) {
  if (!lines || !lines.length) return;
  const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
  const link = document.createElement("a");
  link.download = "naqsh-art.txt";
  link.href = URL.createObjectURL(blob);
  link.click();
  URL.revokeObjectURL(link.href);
}

export function createVideoRecorder(canvas, { onStop }) {
  let mediaRecorder = null;
  let chunks = [];
  let recording = false;

  return {
    isRecording() {
      return recording;
    },
    start(colorMode) {
      chunks = [];
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : "video/webm";

      mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: "video/webm" });
        const link = document.createElement("a");
        link.download = `naqsh-${colorMode}.webm`;
        link.href = URL.createObjectURL(blob);
        link.click();
        URL.revokeObjectURL(link.href);
        recording = false;
        if (onStop) onStop();
      };

      mediaRecorder.start();
      recording = true;
    },
    stop() {
      if (recording && mediaRecorder) {
        mediaRecorder.stop();
      }
    },
  };
}
