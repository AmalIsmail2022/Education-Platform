// Course covers: the course's own image, or else one of the illustrated
// home-page covers (public/images/courses) picked by subject, so a course
// card never shows an empty box.
const BY_SUBJECT = [
  [/math|algebra|geometry|رياض|جبر|هندس/i, "algebra"],
  [/physic|فيزي/i, "physics"],
  [/chem|كيمي/i, "chemistry"],
  [/english|grammar|language|إنجليز|انجليز|لغ/i, "english"],
  [/program|javascript|code|coding|computer|برمج|حاسب/i, "javascript"],
];
const ALL = BY_SUBJECT.map(([, name]) => name);

export function coverOf(course) {
  if (course?.cover?.url) return course.cover.url;
  const text = `${course?.category ?? ""} ${course?.title ?? ""}`;
  const hit = BY_SUBJECT.find(([re]) => re.test(text));
  if (hit) return `/images/courses/${hit[1]}.webp`;
  // anything else: always the same cover for the same course
  const key = String(course?._id ?? course?.title ?? "");
  const n = [...key].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return `/images/courses/${ALL[n % ALL.length]}.webp`;
}
