"use client";
import { useEffect, useRef } from "react";
import "./home.css";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import "@/components/courses/courses.css";
import { CourseGrid } from "@/views/courses/CoursesPage";
import { fetchCourses } from "@/redux/apiCalls/courseApicalls";
import { fetchCategories } from "@/redux/apiCalls/categoryApicalls";
import { useLang, usePick, useT } from "@/i18n";

// [photo, name, subject] in both languages
const staff = [
  ["man-1", { en: "Mr. Ahmed Ali", ar: "أ. أحمد علي" }, { en: "English", ar: "اللغة الإنجليزية" }],
  ["man-3", { en: "Mr. Srour Atef", ar: "أ. سرور عاطف" }, { en: "History", ar: "التاريخ" }],
  ["user-1", { en: "Mrs. Rahma Sayed", ar: "أ. رحمة سيد" }, { en: "French", ar: "اللغة الفرنسية" }],
  ["man-11", { en: "Mr. Mounir Naguib", ar: "أ. منير نجيب" }, { en: "Social Studies", ar: "الدراسات الاجتماعية" }],
  ["user", { en: "Mrs. Yarra Rami", ar: "أ. يارا رامي" }, { en: "Math", ar: "الرياضيات" }],
  ["man-7", { en: "Mr. Nour Kamal", ar: "أ. نور كمال" }, { en: "Computer", ar: "الحاسب الآلي" }],
  ["user-7", { en: "Mrs. Nahed Samir", ar: "أ. ناهد سمير" }, { en: "English", ar: "اللغة الإنجليزية" }],
  ["man-10", { en: "Mr. Ashraf Allaa", ar: "أ. أشرف علاء" }, { en: "Science", ar: "العلوم" }],
];

// what the platform really does: [icon, key]
const features = [
  ["bi-play-btn", "video"],
  ["bi-patch-check", "quiz"],
  ["bi-calendar-week", "schedule"],
  ["bi-wallet2", "wallet"],
  ["bi-people", "parents"],
  ["bi-chat-dots", "messages"],
];

// subject name -> icon (anything else gets a book)
const subjectIcon = (title = "") => {
  const s = title.toLowerCase();
  if (/math|رياض/.test(s)) return "bi-calculator";
  if (/phys|فيزي/.test(s)) return "bi-lightning-charge";
  if (/chem|كيمي/.test(s)) return "bi-droplet-half";
  if (/bio|أحياء/.test(s)) return "bi-flower1";
  if (/english|french|arab|لغة|إنجليز|فرنس|عرب/.test(s)) return "bi-translate";
  if (/program|computer|code|برمج|حاسب/.test(s)) return "bi-code-slash";
  if (/hist|geo|social|تاريخ|جغراف/.test(s)) return "bi-globe2";
  return "bi-book";
};

// ---------- decorative shapes ----------
// small outlined/filled shapes that float in the section backgrounds
const shapeSvg = {
  plus: <path d="M12 3v18M3 12h18" />,
  triangle: <path d="M12 3.5 21 20H3z" />,
  squiggle: <path d="M2 12c8-10 16-10 24 0s16 10 24 0 16-10 24 0" />,
  star: <path d="M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12 7-1 11-5 12-12z" />,
};
const viewBox = { squiggle: "0 0 74 24" };

// items: [shape, motion, style]; shape is a key of shapeSvg or one of
// ring | ring-dash | dots | half | blob (drawn in CSS)
function Deco({ items }) {
  return (
    <div className="deco-layer" aria-hidden="true">
      {items.map(([shape, motion, style], i) => (
        <span key={i} className={`deco deco-${shape} deco-a-${motion}`} style={style}>
          {shapeSvg[shape] && <svg viewBox={viewBox[shape] || "0 0 24 24"}>{shapeSvg[shape]}</svg>}
        </span>
      ))}
    </div>
  );
}

const TEAL = "var(--brand)";
const ORANGE = "var(--accent)";
const deco = {
  hero: [
    ["dots", "drift", { top: "120px", insetInlineStart: "2%", "--s": "70px", "--c": TEAL, "--o": 0.35 }],
    ["plus", "spin", { top: "24%", insetInlineStart: "44%", "--s": "22px", "--c": ORANGE }],
    ["ring", "float", { bottom: "22%", insetInlineStart: "6%", "--s": "34px", "--c": ORANGE, "--d": "-2s" }],
    ["squiggle", "drift", { top: "17%", insetInlineEnd: "4%", "--s": "26px", "--c": TEAL, "--d": "-4s" }],
    ["star", "pulse", { bottom: "16%", insetInlineEnd: "46%", "--s": "18px", "--c": TEAL }],
    ["triangle", "spin", { top: "60%", insetInlineEnd: "3%", "--s": "24px", "--c": ORANGE, "--t": "26s" }],
  ],
  subjects: [
    ["half", "float", { top: "30px", insetInlineEnd: "6%", "--s": "56px", "--c": ORANGE, "--o": 0.25 }],
    ["plus", "spin", { top: "70px", insetInlineStart: "48%", "--s": "18px", "--c": TEAL }],
    ["dots", "drift", { bottom: "10px", insetInlineStart: "1%", "--s": "54px", "--c": ORANGE, "--o": 0.35 }],
  ],
  features: [
    ["ring-dash", "spin", { top: "-60px", insetInlineEnd: "-60px", "--s": "220px", "--c": "rgba(255,255,255,.35)", "--o": 1, "--t": "60s" }],
    ["dots", "drift", { top: "50px", insetInlineStart: "3%", "--s": "80px", "--c": "rgba(255,255,255,.4)", "--o": 1 }],
    ["star", "pulse", { top: "90px", insetInlineEnd: "22%", "--s": "20px", "--c": ORANGE, "--o": 0.9 }],
    ["squiggle", "drift", { bottom: "40px", insetInlineStart: "8%", "--s": "24px", "--c": ORANGE, "--o": 0.8, "--d": "-3s" }],
    ["plus", "spin", { bottom: "70px", insetInlineEnd: "6%", "--s": "22px", "--c": "rgba(255,255,255,.7)", "--o": 1 }],
  ],
  courses: [
    ["blob", "morph", { top: "40px", insetInlineEnd: "-80px", "--s": "260px", "--c": TEAL }],
    ["triangle", "spin", { top: "36px", insetInlineStart: "44%", "--s": "22px", "--c": ORANGE, "--t": "24s" }],
    ["ring", "float", { bottom: "60px", insetInlineStart: "1%", "--s": "40px", "--c": TEAL, "--d": "-1s" }],
  ],
  teachers: [
    ["dots", "drift", { top: "40px", insetInlineEnd: "3%", "--s": "70px", "--c": TEAL, "--o": 0.35 }],
    ["squiggle", "drift", { top: "120px", insetInlineStart: "2%", "--s": "24px", "--c": ORANGE }],
    ["plus", "spin", { bottom: "50px", insetInlineEnd: "10%", "--s": "20px", "--c": ORANGE }],
    ["half", "float", { bottom: "30px", insetInlineStart: "4%", "--s": "48px", "--c": TEAL, "--o": 0.2, "--d": "-3s" }],
  ],
  cta: [
    ["ring", "float", { bottom: "-30px", insetInlineStart: "38%", "--s": "90px", "--c": "rgba(255,255,255,.25)", "--o": 1 }],
    ["plus", "spin", { top: "24px", insetInlineStart: "30%", "--s": "20px", "--c": ORANGE, "--o": 1 }],
    ["star", "pulse", { bottom: "26px", insetInlineEnd: "34%", "--s": "16px", "--c": "#fff", "--o": 0.8 }],
  ],
};

// elements marked data-reveal fade in when they scroll into view (once).
// Content stays visible without JS or for people who ask for less motion.
function useReveal(ref, key) {
  useEffect(() => {
    const root = ref.current;
    if (!root || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    root.classList.add("reveal-on");
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }),
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    root.querySelectorAll("[data-reveal]:not(.in)").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ref, key]);
}

// the number counts up from 0 the first time it is seen; the real value is
// rendered first, so it is right without JS
function CountUp({ value }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof value !== "number" || value < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame;
    const run = () => {
      const start = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - start) / 1400);
        el.textContent = Math.round(value * (1 - Math.pow(1 - p, 3)));
        if (p < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        io.disconnect();
        run();
      }
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      el.textContent = value;
    };
  }, [value]);
  return <span ref={ref}>{value}</span>;
}

// subjects slide by on their own in an endless loop; hover (or keyboard focus)
// pauses it. The list is repeated so short lists still fill a wide screen, then
// the whole row is drawn twice: moving by exactly one row loops seamlessly.
function SubjectCarousel({ categories }) {
  const pick = usePick();
  const repeat = Math.max(1, Math.ceil(8 / categories.length));
  const row = Array.from({ length: repeat }, () => categories).flat();
  const card = (c, i, copy) => (
    <Link
      key={`${copy}-${i}-${c._id}`}
      href={`/courses?category=${encodeURIComponent(c.title)}`}
      className="subject-card"
      // only the first copy is read by screen readers and reached with Tab
      aria-hidden={copy > 0 || i >= categories.length ? true : undefined}
      tabIndex={copy > 0 || i >= categories.length ? -1 : undefined}
    >
      <span className="subject-icon">
        <i className={`bi ${subjectIcon(c.title)}`}></i>
      </span>
      <span>{pick(c, "title")}</span>
    </Link>
  );
  return (
    <div className="subject-marquee">
      <div className="subject-track" style={{ "--marquee-time": `${row.length * 3.5}s` }}>
        {[0, 1].map((copy) => (
          <div className="subject-row" key={copy}>
            {row.map((c, i) => card(c, i, copy))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Home() {
  const dispatch = useDispatch();
  const t = useT();
  const lang = useLang();
  const { courses } = useSelector((state) => state.course);
  const { categories } = useSelector((state) => state.category);
  // the saved login decides whether cards say "joined"
  const ready = useSelector((state) => state.auth.ready && state.authstudent.ready);
  const homeRef = useRef(null);
  // run again when the subjects section appears
  useReveal(homeRef, categories?.length);

  useEffect(() => {
    if (ready) dispatch(fetchCourses());
  }, [dispatch, ready]);
  useEffect(() => {
    dispatch(fetchCategories());
  }, [dispatch]);

  const stats = [
    [courses.length || "—", t("home.statCourses")],
    [staff.length, t("home.statTeachers")],
    [categories?.length || "—", t("home.statSubjects")],
  ];

  return (
    <section className="home" ref={homeRef}>
      {/* hero */}
      <div className="hero">
        <div className="hero-glow hero-glow-1" aria-hidden="true"></div>
        <div className="hero-glow hero-glow-2" aria-hidden="true"></div>
        <Deco items={deco.hero} />
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="hero-pill">
              <i className="bi bi-stars"></i> {t("home.pill")}
            </span>
            <h1 className="hero-title">
              {t("home.titleStart")} <span className="grad-text">{t("home.titleHighlight")}</span>
            </h1>
            <p className="hero-text">{t("home.subtitle")}</p>
            <div className="hero-actions">
              <Link href="/contactus" className="btn btn-primary">
                {t("home.registerNow")} <i className="bi bi-arrow-right"></i>
              </Link>
              <Link href="/courses" className="btn btn-ghost">
                <i className="bi bi-collection-play"></i> {t("home.browse")}
              </Link>
            </div>
            <dl className="hero-stats">
              {stats.map(([n, label]) => (
                <div key={label}>
                  <dt>
                    <CountUp value={n} />
                  </dt>
                  <dd>{label}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* a small picture of the student's dashboard, drawn in HTML */}
          <div className="hero-visual" aria-hidden="true">
            <span className="hv-orbit"></span>
            <span className="hv-dotgrid"></span>
            <div className="hv-glow"></div>
            <div className="hv-window">
              <div className="hv-bar">
                <span className="hv-dots">
                  <i></i>
                  <i></i>
                  <i></i>
                </span>
                <span className="hv-live">
                  <span className="live-dot"></span> {t("home.mockLive")}
                </span>
              </div>
              <div className="hv-player">
                <span className="hv-subject">
                  <i className="bi bi-lightning-charge-fill"></i> {t("home.mockSubject")}
                </span>
                <span className="hv-play">
                  <i className="bi bi-play-fill"></i>
                </span>
                <div className="hv-controls">
                  <div className="hv-scrub">
                    <span style={{ width: "68%" }}></span>
                  </div>
                  <div className="hv-time">
                    <span>12:24</span>
                    <span>18:15</span>
                  </div>
                </div>
              </div>
              <div className="hv-body">
                <strong>{t("home.mockLecture")}</strong>
                <div className="hv-progress">
                  <div className="hv-track">
                    <span style={{ width: "68%" }}></span>
                  </div>
                  <small>68% · {t("home.mockProgress")}</small>
                </div>
              </div>
            </div>
            <div className="hv-chip hv-chip-quiz">
              <span className="hv-ring" style={{ "--p": 90 }}>
                <i className="bi bi-check2"></i>
              </span>
              <div>
                <strong dir="ltr">9 / 10</strong>
                <small>{t("home.mockQuiz")}</small>
              </div>
            </div>
            <div className="hv-chip hv-chip-cert">
              <span className="hv-icon">
                <i className="bi bi-patch-check-fill"></i>
              </span>
              <div>
                <strong>{t("home.mockCert")}</strong>
                <small dir="ltr">MNH-2026-000142</small>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* a thin line with a star between the hero and the sections */}
      <div className="hero-divider" aria-hidden="true">
        <span>
          <i className="bi bi-stars"></i>
        </span>
      </div>

      {/* subjects */}
      {categories?.length > 0 && (
        <div className="home-section">
          <Deco items={deco.subjects} />
          <div className="section-head" data-reveal>
            <span className="eyebrow">{t("home.subjectsEyebrow")}</span>
            <h2>{t("sidebar.title")}</h2>
          </div>
          <div data-reveal style={{ "--i": 2 }}>
            <SubjectCarousel categories={categories} />
          </div>
        </div>
      )}

      {/* features */}
      <div className="home-section home-band home-band-dark">
        <Deco items={deco.features} />
        <div className="section-head" data-reveal>
          <span className="eyebrow">{t("home.featuresEyebrow")}</span>
          <h2>{t("home.featuresTitle")}</h2>
          <p>{t("home.featuresText")}</p>
        </div>
        <div className="feature-grid">
          {features.map(([icon, key], i) => (
            <div key={key} className="feature-card" data-reveal style={{ "--i": i % 3 }}>
              <span className="feature-icon">
                <i className={`bi ${icon}`}></i>
              </span>
              <h3>{t(`home.f.${key}`)}</h3>
              <p>{t(`home.f.${key}Text`)}</p>
            </div>
          ))}
        </div>
      </div>

      {/* latest courses */}
      <div className="home-section">
        <Deco items={deco.courses} />
        <div className="section-head section-head-row" data-reveal>
          <div>
            <span className="eyebrow">{t("home.coursesEyebrow")}</span>
            <h2>{t("courses.latest")}</h2>
          </div>
          <Link href="/courses" className="link-arrow">
            {t("courses.all")} <i className="bi bi-arrow-right"></i>
          </Link>
        </div>
        <div data-reveal="zoom" style={{ "--i": 1 }}>
          <CourseGrid courses={courses.slice(0, 6)} empty="courses.none" />
        </div>
      </div>

      {/* teachers + mission */}
      <div className="home-section home-band">
        <Deco items={deco.teachers} />
        <div className="section-head" data-reveal>
          <span className="eyebrow">{t("mission.title")}</span>
          <h2>{t("home.teachersTitle")}</h2>
          <p>{t("mission.text")}</p>
        </div>
        <div className="teacher-grid">
          {staff.map(([image, name, role], i) => (
            <div className="teacher-card" key={image} data-reveal style={{ "--i": i % 4 }}>
              <img src={`/images/staff/${image}.png`} alt="" />
              <h3>{name[lang]}</h3>
              <p>{role[lang]}</p>
            </div>
          ))}
        </div>
      </div>

      {/* call to action */}
      <div className="home-section">
        <div className="cta-band" data-reveal="zoom">
          <Deco items={deco.cta} />
          <div>
            <h2>{t("home.ctaTitle")}</h2>
            <p>{t("home.ctaText")}</p>
          </div>
          <div className="hero-actions">
            <Link href="/contactus" className="btn btn-light">
              {t("home.registerNow")} <i className="bi bi-arrow-right"></i>
            </Link>
            <Link href="/studentlogin" className="btn btn-outline-light">
              {t("header.studentLogin")}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
