import { storyVideoPosterReference } from '@/entities/story/model/bodyVideo';

export async function captureStoryVideoPoster(file: File, videoId: string) {
  const video = document.createElement('video');
  const url = URL.createObjectURL(file);
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';

  try {
    return await new Promise<string | null>((resolve) => {
      const timeout = window.setTimeout(() => finish(null), 4000);
      function finish(reference: string | null) {
        window.clearTimeout(timeout);
        resolve(reference);
      }

      video.onerror = () => finish(null);
      video.onloadedmetadata = () => {
        if (!Number.isFinite(video.duration) || video.duration <= 0) {
          finish(null);
          return;
        }
        // Give a fade-in a chance to clear while keeping short clips in bounds.
        video.currentTime = Math.min(2, video.duration / 4);
      };
      video.onseeked = () => {
        const width = video.videoWidth;
        const height = video.videoHeight;
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        if (!context || !width || !height) {
          finish(null);
          return;
        }

        try {
          // Safari can display WebP but its canvas may only encode JPEG/PNG.
          const format = canvas
            .toDataURL('image/webp')
            .startsWith('data:image/webp;')
            ? 'image/webp'
            : 'image/jpeg';
          for (const maxEdge of [320, 240, 160, 120]) {
            const scale = Math.min(1, maxEdge / Math.max(width, height));
            canvas.width = Math.max(1, Math.round(width * scale));
            canvas.height = Math.max(1, Math.round(height * scale));
            context.drawImage(video, 0, 0, canvas.width, canvas.height);
            const reference = storyVideoPosterReference(videoId, {
              src: canvas.toDataURL(format, 0.7),
              width,
              height,
            });
            if (reference) {
              finish(reference);
              return;
            }
          }
        } catch {
          // Unsupported video decoding or image encoding must not block the upload.
        }
        finish(null);
      };
      video.src = url;
    });
  } finally {
    video.onerror = null;
    video.onloadedmetadata = null;
    video.onseeked = null;
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
