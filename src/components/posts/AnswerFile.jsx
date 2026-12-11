"use client";
import { answerPreview } from "@/utils/format";
import { useT } from "@/i18n";

// a student's answer file: an image preview when there is one, otherwise a link
export default function AnswerFile({ url, className }) {
  const t = useT();
  const preview = answerPreview(url);
  return (
    <a href={url} target="_blank" rel="noreferrer">
      {preview ? (
        <img src={preview} alt="" className={className} />
      ) : (
        <span
          className={className}
          style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "10px", fontSize: "22px" }}
        >
          <i className="bi bi-file-earmark-text"></i> {t("posts.openAnswerFile")}
        </span>
      )}
    </a>
  );
}
