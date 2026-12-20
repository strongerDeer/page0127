const sizes = new Map<
  string,
  Promise<{ width: number; height: number } | null>
>();

export const spineImageSize = (key: string, href = key) => {
  const cached = sizes.get(key);
  if (cached) return cached;

  const image = new Image();
  image.src = href;
  const size = image.decode().then(
    () => ({ width: image.naturalWidth, height: image.naturalHeight }),
    () => {
      if (sizes.get(key) === size) sizes.delete(key);
      return null;
    }
  );
  if (sizes.size >= 1024) {
    const oldest = sizes.keys().next().value;
    if (oldest !== undefined) sizes.delete(oldest);
  }
  sizes.set(key, size);
  return size;
};
