"use client";
import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { useT } from "@/i18n";
import Watermark from "./Watermark";

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
const SAVE_EVERY = 5; // seconds of playback between saved positions
const positionKey = (lessonId) => `lecture-position-${lessonId}`;

// 75 -> "1:15", 3725 -> "1:02:05"
export function formatTime(total) {
  const s = Math.floor(total % 60).toString().padStart(2, "0");
  const m = Math.floor((total / 60) % 60);
  const h = Math.floor(total / 3600);
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

function readPosition(lessonId) {
  try {
    return Number(localStorage.getItem(positionKey(lessonId))) || 0;
  } catch {
    return 0;
  }
}
function writePosition(lessonId, seconds) {
  try {
    if (seconds > 0) localStorage.setItem(positionKey(lessonId), String(Math.floor(seconds)));
    else localStorage.removeItem(positionKey(lessonId));
  } catch {}
}

// fullscreen on the frame (not the <video>), so the watermark stays on top
export function toggleFullscreen(element) {
  if (!element) return;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else element.requestFullscreen?.().catch(() => {});
}

// The browser's own <video>/<audio> with speed buttons, resume-where-you-stopped,
// clickable parts and the student's moving watermark. `src` is a short-lived
// /api/v1/media link; onExpired asks for a fresh one when it stops working.
export default function MediaPlayer({ lessonId, src, type = "video", chapters = [], watermark, onExpired, onFinished }) {
  const t = useT();
  const media = useRef(null);
  const frame = useRef(null);
  const resumeAt = useRef(null);
  const lastSaved = useRef(0);
  const [speed, setSpeed] = useState(1);
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (media.current) media.current.playbackRate = speed;
  }, [speed]);

  const onLoaded = () => {
    const el = media.current;
    // a refreshed link: continue from where the old one stopped
    if (el && resumeAt.current !== null) {
      el.currentTime = resumeAt.current;
      resumeAt.current = null;
      el.playbackRate = speed;
      el.play().catch(() => {});
      return;
    }
    const saved = readPosition(lessonId);
    if (el && saved > 5 && saved < el.duration - 5) {
      el.currentTime = saved;
      toast.info(t("lecture.resumed"), { toastId: "resumed" });
    }
    if (el) el.playbackRate = speed;
  };

  const onTimeUpdate = () => {
    const time = media.current?.currentTime ?? 0;
    setNow(time);
    if (Math.abs(time - lastSaved.current) >= SAVE_EVERY) {
      lastSaved.current = time;
      writePosition(lessonId, time);
    }
  };

  const seek = (time) => {
    if (!media.current) return;
    media.current.currentTime = time;
    media.current.play().catch(() => {});
  };

  // the part being played: the last one that started before "now"
  const activePart = chapters.reduce((found, c, i) => (c.time <= now ? i : found), -1);
  const shared = {
    ref: media,
    src,
    controls: true,
    controlsList: "nodownload noplaybackrate nofullscreen noremoteplayback",
    disableRemotePlayback: true,
    preload: "metadata",
    onError: () => {
      if (!onExpired || resumeAt.current !== null) return;
      resumeAt.current = media.current?.currentTime ?? 0;
      onExpired();
    },
    onLoadedMetadata: onLoaded,
    onTimeUpdate,
    onEnded: () => {
      writePosition(lessonId, 0);
      onFinished?.();
    },
    onContextMenu: (e) => e.preventDefault(),
  };

  return (
    <div className="media-player">
      <div
        ref={frame}
        className={`media-frame ${type === "audio" ? "media-frame-audio" : ""}`}
        onContextMenu={(e) => e.preventDefault()}
        onDoubleClick={() => type !== "audio" && toggleFullscreen(frame.current)}
      >
        {type !== "audio" && <Watermark text={watermark} />}
        {type === "audio" ? (
          <>
            <i className="bi bi-music-note-beamed media-audio-icon"></i>
            <audio {...shared} />
          </>
        ) : (
          <video {...shared} playsInline disablePictureInPicture />
        )}
      </div>

      <div className="media-toolbar">
        <div className="media-speed" role="group" aria-label={t("lecture.speed")}>
          <span>{t("lecture.speed")}:</span>
          {SPEEDS.map((s) => (
            <button key={s} type="button" className={s === speed ? "active" : ""} onClick={() => setSpeed(s)}>
              {s}×
            </button>
          ))}
        </div>
        {type !== "audio" && (
          <button type="button" className="media-fullscreen" onClick={() => toggleFullscreen(frame.current)}>
            <i className="bi bi-arrows-fullscreen"></i> {t("protect.fullscreen")}
          </button>
        )}
      </div>

      {chapters.length > 0 && (
        <div className="media-parts">
          <h3>{t("lecture.parts")}</h3>
          <ol>
            {chapters.map((c, i) => (
              <li key={`${c.time}-${i}`} className={i === activePart ? "active" : ""}>
                <button type="button" onClick={() => seek(c.time)}>
                  <span className="ltr">{formatTime(c.time)}</span> {c.title}
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
