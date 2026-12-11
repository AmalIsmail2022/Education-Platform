"use client";
import Link from "next/link";
import "./courses.css";
import { usePick, useT } from "@/i18n";
import { coverOf } from "@/lib/covers";

export function PriceBadge({ price }) {
  const t = useT();
  return price > 0 ? (
    <span className="course-badge yellow">{t("courses.price", { price })}</span>
  ) : (
    <span className="course-badge green">{t("courses.free")}</span>
  );
}

export default function CourseCard({ course }) {
  const t = useT();
  const pick = usePick();
  return (
    <Link href={`/courses/${course._id}`} className="course-card">
      <div className="course-cover">
        <img src={coverOf(course)} alt="" loading="lazy" />
        <div className="course-badges">
          <PriceBadge price={course.price} />
          {course.enrolled && <span className="course-badge">{t("courses.enrolled")}</span>}
          {course.viaClass && <span className="course-badge">{t("courses.viaClass")}</span>}
        </div>
      </div>
      <div className="course-card-body">
        <div className="course-card-title">{pick(course, "title")}</div>
        <div className="course-card-description">{pick(course, "description")}</div>
        <div className="course-card-meta">
          <span>{t("courses.by", { name: course.teacher?.username ?? "" })}</span>
          <span>{pick(course, "category")}</span>
        </div>
        {course.completedCount !== undefined && (course.enrolled || course.viaClass) && course.lessonsCount > 0 && (
          <div className="course-progress small">
            <span className="progress-bar">
              <span style={{ width: `${Math.round((course.completedCount / course.lessonsCount) * 100)}%` }}></span>
            </span>
            <small className="ltr">
              {course.completedCount}/{course.lessonsCount}
            </small>
          </div>
        )}
        <div className="course-card-meta" style={{ marginTop: 0 }}>
          <span>
            <i className="bi bi-collection-play"></i> {t("courses.lectures", { n: course.lessonsCount ?? 0 })}
          </span>
          <span>
            <i className="bi bi-people"></i> {t("courses.students", { n: course.studentsCount ?? 0 })}
          </span>
        </div>
      </div>
    </Link>
  );
}
