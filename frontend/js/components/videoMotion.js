/**
 * Code Cup Coffee — Motion Graphics Video Controller (Vanilla JS)
 * Handles autoPlay, muted, loop, playsInline, lazy loading via IntersectionObserver,
 * play/pause toggles, and fallback poster handling.
 */

export const initMotionVideos = () => {
  // Check reduced motion preference
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Hero Background Video
  const heroVideo = document.getElementById('hero-background-video');
  if (heroVideo && !prefersReducedMotion) {
    heroVideo.muted = true;
    const playPromise = heroVideo.play();
    if (playPromise !== undefined) {
      playPromise.catch((err) => {
        console.info('[Video] Hero autoplay deferred by browser policy:', err.message);
      });
    }
  }

  // 2. Lazy Load In-Viewport Videos
  const lazyVideos = document.querySelectorAll('video[data-lazy-motion="true"]');
  if ('IntersectionObserver' in window && !prefersReducedMotion) {
    const videoObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const vid = entry.target;
        if (entry.isIntersecting) {
          if (vid.paused) {
            const p = vid.play();
            if (p !== undefined) p.catch(() => {});
          }
        } else {
          if (!vid.paused) {
            vid.pause();
          }
        }
      });
    }, { threshold: 0.25 });

    lazyVideos.forEach((video) => {
      videoObserver.observe(video);
    });
  }

  // 3. Bind Play / Pause toggle buttons
  document.querySelectorAll('.motion-video-pause-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const container = btn.closest('.motion-video-container');
      if (!container) return;
      const video = container.querySelector('video');
      if (!video) return;

      if (video.paused) {
        video.play();
        btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`;
        btn.setAttribute('aria-label', 'Pause Video');
      } else {
        video.pause();
        btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>`;
        btn.setAttribute('aria-label', 'Play Video');
      }
    });
  });

  // 4. Video Error Fallback handling
  document.querySelectorAll('video').forEach((video) => {
    video.addEventListener('error', () => {
      console.warn('[Video] Playback error on:', video.src, '— falling back to poster');
      video.style.display = 'none';
      if (video.parentElement) {
        const posterUrl = video.getAttribute('poster');
        if (posterUrl) {
          video.parentElement.style.backgroundImage = `url('${posterUrl}')`;
          video.parentElement.style.backgroundSize = 'cover';
          video.parentElement.style.backgroundPosition = 'center';
        }
      }
    });
  });
};
