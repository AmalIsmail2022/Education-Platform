"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import "@/components/courses/courses.css";
import Loader from "@/components/loader/Loader";
import { Fact, PageTop } from "@/components/ui-page/UiPage";
import { CourseGrid } from "./CoursesPage";
import { fetchMyCourses } from "@/redux/apiCalls/courseApicalls";
import { useT } from "@/i18n";

// a student's courses: joined, or open through his class
export default function MyCourses() {
  const dispatch = useDispatch();
  const t = useT();
  const { myCourses } = useSelector((state) => state.course);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    Promise.resolve(dispatch(fetchMyCourses())).finally(() => setLoaded(true));
  }, [dispatch]);
  const done = myCourses.filter((c) => c.lessonsCount > 0 && c.completedCount >= c.lessonsCount).length;

  return (
    <section className="ui-page">
      <PageTop
        eyebrow={t("student.learning")}
        icon="bi-collection-play"
        title={t("courses.mine")}
        text={t("student.coursesText")}
        back={{ href: "/dashboard", label: t("dash.menu") }}
      >
        <Fact icon="bi-collection-play-fill" value={myCourses.length} label={t("dash.courses")} />
        <Fact icon="bi-trophy" value={done} label={t("student.finished")} />
        <Link href="/courses" className="ui-btn ui-btn-primary">
          <i className="bi bi-search"></i> {t("courses.browse")}
        </Link>
      </PageTop>
      <div className="ui-body ui-in">
        {!loaded && myCourses.length === 0 ? (
          <Loader label={t("common.loading")} />
        ) : (
          <CourseGrid courses={myCourses} empty="courses.mineNone" />
        )}
      </div>
    </section>
  );
}
