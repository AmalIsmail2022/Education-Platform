"use client";
import Link from "next/link";
import { useDates, useT } from "@/i18n";
import "./posts.css";
import AnswerFile from "./AnswerFile";

export default function StudentPostItem({ studentpost, studentname, studentId }) {
  const t = useT();
  const { date } = useDates();
  const profileLink = studentId
    ? `/studentprofile/${studentId}`
    : `/studentprofile/${studentpost?.student?._id}`;

  return (
    <div className="post-item">
      <div className="post-item-image-wrapper">
        <div className="post-item-image-cont">
          <AnswerFile url={studentpost?.file.url} className="post-item-image" />
        </div>
      </div>
      <div className="post-item-info-wrapper">
        <div className="post-item-info">
          <div className="post-item-author">
            <strong>{t("posts.student")} </strong>
            <Link className="post-item-username" href={profileLink}>
              {studentname ? studentname : studentpost?.student?.studentname}
            </Link>
          </div>
          <div className="post-item-date">
            {date(studentpost?.createdAt)}
          </div>
        </div>
        <div className="post-item-details">
          <h4 className="post-item-title">{studentpost?.title}</h4>
          <Link
            className="post-item-category"
            href={`/posts/categories/${studentpost?.category}`}
          >
            {studentpost?.category}
          </Link>
        </div>
        <p className="post-item-description">{studentpost?.description}</p>
        <div className="read-more">
          <Link
            className="post-item-link"
            href={`/posts/student-post-details/${studentpost._id}`}
          >
            {t("posts.moreDetails")}
          </Link>
        </div>
      </div>
    </div>
  );
}
