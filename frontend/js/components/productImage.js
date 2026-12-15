export const bindProductImage = (image, fallback) => {
  const useFallback = () => {
    image.addEventListener('error', () => { image.hidden = true; }, { once: true });
    if (!fallback || image.src === fallback) {
      image.hidden = true;
      return;
    }
    image.src = fallback;
  };
  image.addEventListener('error', useFallback, { once: true });
};
