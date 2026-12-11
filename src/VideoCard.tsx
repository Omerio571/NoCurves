import type { LessonVideo } from './lessons.ts'

export function VideoCard({ video, label }: { video: LessonVideo; label: string }) {
  return (
    <a className="lesson-video panel" href={video.url} target="_blank" rel="noopener noreferrer">
      <span className="lesson-video-play" aria-hidden="true">
        ▶
      </span>
      <span>
        <span className="section-label">{label}</span>
        <strong>{video.title}</strong>
        <small>
          {video.publisher} · {video.duration}
        </small>
      </span>
      <span className="lesson-video-open" aria-hidden="true">
        Watch video ↗
      </span>
    </a>
  )
}
