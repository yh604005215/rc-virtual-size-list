export function waitFrame(frame: number) {
  if (frame <= 0) {
    return Promise.resolve();
  }

  let currentFrame = 0;

  return new Promise<void>((resolve) => {
    const step = () => {
      currentFrame += 1;

      if (currentFrame >= frame) {
        resolve();
        return;
      }

      window.requestAnimationFrame(step);
    };

    window.requestAnimationFrame(step);
  });
}
