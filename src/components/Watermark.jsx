"use client";
import { useEffect, useState } from "react";

const MOVE_EVERY = 4000; // ms

// The student's name and phone, drifting over the video/PDF so a screen
// recording always shows who it came from. Purely visual: it can't stop a
// recording, but it makes leaked copies traceable.
export default function Watermark({ text }) {
  const [spot, setSpot] = useState({ top: 10, left: 10 });

  useEffect(() => {
    if (!text) return;
    const move = () => setSpot({ top: 5 + Math.random() * 80, left: 5 + Math.random() * 60 });
    move();
    const id = setInterval(move, MOVE_EVERY);
    return () => clearInterval(id);
  }, [text]);

  if (!text) return null;
  return (
    <div className="watermark" aria-hidden="true" style={{ top: `${spot.top}%`, insetInlineStart: `${spot.left}%` }}>
      {text}
    </div>
  );
}
