import { randomInt } from "crypto";
import { json } from "@/lib/http";
import {
  CertificateModel,
  CourseModel,
  LessonProgressModel,
  PostModel,
  QuizAttemptModel,
  QuizModel,
  StudentModel,
} from "@/models";
import { courseAccess } from "./courseAccess";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

// A course is complete for a student when every lecture is completed and every
// published quiz / exam of it is passed.
export async function courseCompletion(courseId, studentId) {
  const [lessons, done, quizzes] = await Promise.all([
    PostModel.countDocuments({ course: courseId }),
    LessonProgressModel.countDocuments({ course: courseId, student: studentId }),
    QuizModel.find({ course: courseId, published: true }).select("_id").lean(),
  ]);
  const passed = await QuizAttemptModel.distinct("quiz", { student: studentId, passed: true, quiz: { $in: quizzes.map((q) => q._id) } });
  return {
    lectures: { done, total: lessons },
    quizzes: { passed: passed.length, total: quizzes.length },
    complete: lessons > 0 && done >= lessons && passed.length >= quizzes.length,
  };
}

const newNumber = () =>
  `MNH-${new Date().getFullYear()}-${Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")}`;

/**---------------------------------------------------------------
 * @desc    get my certificate for a course I completed (made the first time)
 * @route   /api/v1/courses/certificate/:id
 * @method  POST
 * @access  private (students of the course who completed it)
 ----------------------------------------------------------------*/
export async function issueCertificate({ params, auth: student }) {
  const course = await CourseModel.findById(params.id).populate("teacher", "username").lean();
  if (!course) return json({ message: "course not found" }, 404);
  if (!(await courseAccess(course, student)).canView) return json({ message: "join the course first" }, 403);
  const existing = await CertificateModel.findOne({ student: student.id, course: course._id }).lean();
  if (existing) return json({ message: "certificate ready", certificate: existing });

  const completion = await courseCompletion(course._id, student.id);
  if (!completion.complete) return json({ message: "finish the course first", completion }, 400);
  const me = await StudentModel.findById(student.id).select("studentname").lean();
  for (let tries = 0; tries < 5; tries++) {
    try {
      const certificate = await CertificateModel.create({
        number: newNumber(),
        student: student.id,
        course: course._id,
        studentName: me.studentname,
        courseTitle: course.title,
        teacherName: course.teacher?.username ?? "",
      });
      return json({ message: "certificate ready", certificate }, 201);
    } catch (err) {
      if (err.code !== 11000) throw err;
      // the same student/course at the same moment: return that one; a number clash: try another
      const raced = await CertificateModel.findOne({ student: student.id, course: course._id }).lean();
      if (raced) return json({ message: "certificate ready", certificate: raced });
    }
  }
  throw new Error("could not make a certificate number");
}

/**---------------------------------------------------------------
 * @desc    check a certificate by its number (anyone: employers, parents)
 * @route   /api/v1/certificates/:number
 * @method  GET
 * @access  public
 ----------------------------------------------------------------*/
export async function verifyCertificate({ params }) {
  const number = String(params.number ?? "").toUpperCase();
  if (!/^(ETA|MNH)-\d{4}-[A-Z0-9]{6}$/.test(number)) return json({ message: "certificate not found" }, 404);
  const certificate = await CertificateModel.findOne({ number }).select("number studentName courseTitle teacherName issuedAt course").lean();
  if (!certificate) return json({ message: "certificate not found" }, 404);
  return json({ valid: true, certificate });
}

/**---------------------------------------------------------------
 * @desc    my certificates
 * @route   /api/v1/student/certificates
 * @method  GET
 * @access  private (student)
 ----------------------------------------------------------------*/
export async function myCertificates({ auth: student }) {
  const list = await CertificateModel.find({ student: student.id }).sort({ issuedAt: -1 }).lean();
  return json(list);
}
