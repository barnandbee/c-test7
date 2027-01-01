import { useState } from "preact/hooks";

/** A YouTube video. Shows a still until tapped, so the player only loads when it's wanted. */
export function VideoEmbed({ id, label, url }: { id: string; label: string; url: string }) {
  const [playing, setPlaying] = useState(false);
  const title = label.replace(/^YouTube:\s*/, "");
  return (
    <figure class="video">
      <div class="video-frame">
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`}
            title={title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            // YouTube refuses to play without knowing which site it's on.
            referrerpolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button type="button" aria-label={`Play video: ${title}`} onClick={() => setPlaying(true)}>
            <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" onError={(e) => (e.currentTarget.hidden = true)} />
            <span class="video-play" aria-hidden="true" />
          </button>
        )}
      </div>
      <figcaption>
        {title}.{" "}
        <a href={url} target="_blank" rel="noopener">
          Open in YouTube<span class="visually-hidden">: {title}</span>
        </a>
      </figcaption>
    </figure>
  );
}
