"use client";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import "@/components/courses/courses.css";
import CourseCard from "@/components/courses/CourseCard";
import { fetchCourses } from "@/redux/apiCalls/courseApicalls";
import { fetchCategories } from "@/redux/apiCalls/categoryApicalls";
import { usePick, useT } from "@/i18n";
import PageHero from "@/components/page-hero/PageHero";

export function CourseGrid({ courses, empty }) {
  const t = useT();
  if (!courses.length) return <p className="courses-empty">{t(empty)}</p>;
  return (
    <div className="course-grid">
      {courses.map((course) => (
        <CourseCard key={course._id} course={course} />
      ))}
    </div>
  );
}

// placeholder cards while the catalog loads for the first time
function GridSkeleton() {
  return (
    <div className="course-grid" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="course-card course-skeleton">
          <div className="course-cover"></div>
          <div className="sk-line"></div>
          <div className="sk-line short"></div>
        </div>
      ))}
    </div>
  );
}

// the catalog: /courses or /courses?category=Math
// All courses are loaded once and the subject filter runs in the browser, so a
// click shows the result at once (no new page request, no new API call). The
// URL still changes, so a filtered list can be shared or opened from the home page.
export default function CoursesPage() {
  const dispatch = useDispatch();
  const t = useT();
  const pick = usePick();
  const category = useSearchParams().get("category") ?? "";
  const { courses } = useSelector((state) => state.course);
  const { categories } = useSelector((state) => state.category);
  // the saved login decides whether cards say "joined"
  const ready = useSelector((state) => state.auth.ready && state.authstudent.ready);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    dispatch(fetchCategories());
  }, [dispatch]);

  useEffect(() => {
    if (!ready) return;
    let live = true;
    Promise.resolve(dispatch(fetchCourses())).finally(() => live && setLoaded(true));
    return () => {
      live = false;
    };
  }, [dispatch, ready]);

  const visible = useMemo(
    () => (category ? courses.filter((c) => c.category === category) : courses),
    [courses, category]
  );

  // change the filter without a page request; Next keeps useSearchParams in step
  const goTo = (event, href) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return; // new tab etc.
    event.preventDefault();
    window.history.pushState(null, "", href);
  };
  const filter = (href, label, active) => (
    <a key={href} href={href} className={active ? "active" : ""} aria-current={active ? "page" : undefined} onClick={(e) => goTo(e, href)}>
      {label}
    </a>
  );

  // the chosen subject's name in the visitor's language
  const subjectName = pick(categories.find((c) => c.title === category), "title") || category;

  return (
    <>
      <PageHero
        title={category ? t("courses.inSubject", { category: subjectName }) : t("courses.title")}
        text={t("courses.heroText")}
        crumbs={[
          { href: "/courses", label: t("courses.title"), onClick: category ? (e) => goTo(e, "/courses") : undefined },
          ...(category ? [{ href: `/courses?category=${encodeURIComponent(category)}`, label: subjectName }] : []),
        ]}
      />
      <section className="courses-page courses-page-after-hero">
      <div className="courses-filters">
        {filter("/courses", t("courses.allSubjects"), !category)}
        {categories.map((c) => filter(`/courses?category=${encodeURIComponent(c.title)}`, pick(c, "title"), c.title === category))}
      </div>
      {!loaded && !courses.length ? <GridSkeleton /> : <CourseGrid courses={visible} empty="courses.none" />}
      </section>
    </>
  );
}
