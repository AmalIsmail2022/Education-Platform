// Fills an empty database with sample data.
// Run from the web folder:  npm run seed
// It refuses to run if any users or students already exist, unless --reset is
// given:  npm run seed -- --reset   (deletes EVERYTHING in the database first)
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { UserModel } from "../src/models/userModel.js";
import { StudentModel } from "../src/models/StudentModel.js";
import { CategoryModel } from "../src/models/CategoryModel.js";
import { PostModel } from "../src/models/Post.js";
import { PostStudentModel } from "../src/models/PostStudent.js";
import { CommentModel } from "../src/models/CommentModel.js";
import { StudentCommentModel } from "../src/models/StudentCommentModel.js";
import { TermModel } from "../src/models/TermModel.js";
import { ClassGroupModel } from "../src/models/ClassGroupModel.js";
import { CourseModel } from "../src/models/CourseModel.js";
import { createHmac } from "crypto";
import {
  CodeBatchModel,
  PaymentRequestModel,
  RechargeCodeModel,
  WalletTransactionModel,
} from "../src/models/WalletModels.js";
import { ClassSessionModel, TimetableSlotModel } from "../src/models/ScheduleModels.js";
import { LessonProgressModel } from "../src/models/LessonProgressModel.js";
import { QuizModel } from "../src/models/QuizModels.js";
import { PurchaseModel } from "../src/models/WalletModels.js";
import { ParentModel } from "../src/models/ParentModel.js";
import { ReportCommentModel } from "../src/models/ReportCommentModel.js";
import { ApplicationModel } from "../src/models/ApplicationModel.js";
import { CounterModel, FeePlanModel, InvoiceModel, ReceiptModel } from "../src/models/InvoiceModels.js";
import { AnnouncementModel, ConversationModel, MessageModel, NotificationModel } from "../src/models/NotificationModels.js";
import { ActivityModel } from "../src/models/ActivityModel.js";

const hash = (password) => bcrypt.hash(password, 10);
// sample media hosted outside our cloudinary account, so publicId stays null
const media = (url) => ({ url, publicId: null });

await mongoose.connect(process.env.DB_URI);

if (process.argv.includes("--reset")) {
  const collections = await mongoose.connection.db.listCollections().toArray();
  for (const { name } of collections) {
    await mongoose.connection.db.collection(name).deleteMany({});
  }
  console.log(`--reset: emptied ${collections.length} collections in "${mongoose.connection.db.databaseName}"`);
}

if ((await UserModel.countDocuments()) || (await StudentModel.countDocuments())) {
  console.log("Database already has users or students, nothing was added.");
  await mongoose.disconnect();
  process.exit(0);
}

// users (teachers); the first one is the admin
const [admin, teacher] = await UserModel.create([
  {
    username: "Admin",
    email: "admin@academy.com",
    password: await hash("Admin12345"),
    bio: "Academy administrator",
    isAdmin: true,
    isApproved: true,
    isAccountVerified: true,
  },
  {
    username: "Mr Ahmed",
    email: "teacher@academy.com",
    password: await hash("Teacher12345"),
    bio: "Math and physics teacher",
    isApproved: true,
    isAccountVerified: true,
  },
]);
// an assistant of Mr Ahmed, and a teacher who registered and waits for approval
await UserModel.create([
  {
    username: "Ms Mona",
    email: "assistant@academy.com",
    password: await hash("Assistant12345"),
    bio: "Assistant to Mr Ahmed",
    isApproved: true,
    role: "assistant",
    assistantOf: teacher._id,
  },
  {
    username: "Mr Karim",
    email: "pending@academy.com",
    password: await hash("Pending12345"),
    bio: "New chemistry teacher",
  },
]);

// subjects
const subjects = ["Math", "Physics", "Chemistry", "English", "Programming"];
// Arabic names shown on the Arabic site
const subjectsAr = {"Math": "الرياضيات", "Physics": "الفيزياء", "Chemistry": "الكيمياء", "English": "اللغة الإنجليزية", "Programming": "البرمجة"};
await CategoryModel.create(subjects.map((title) => ({ title, titleAr: subjectsAr[title] ?? "", user: admin._id })));

// students
const [sara, omar] = await StudentModel.create([
  {
    studentname: "Sara",
    email: "student@academy.com",
    password: await hash("Student12345"),
    phone: "01012345678",
    category1: "Math",
    category2: "Programming",
    bio: "Second year student",
  },
  {
    studentname: "Omar",
    email: "omar@academy.com",
    password: await hash("Student12345"),
    phone: "01123456789",
    category1: "Physics",
    category2: "English",
  },
]);

// terms: last year's (finished) and the current one
const [, currentTerm] = await TermModel.create([
  { name: "2025/2026 - Term 2", startDate: "2026-02-01", endDate: "2026-06-15" },
  { name: "2026/2027 - Term 1", startDate: "2026-09-15", endDate: "2027-01-20", isCurrent: true },
]);

// classes of the current term
const classes = await ClassGroupModel.create([
  { name: "Grade 10-A", term: currentTerm._id, homeroomTeacher: teacher._id, students: [sara._id] },
  { name: "Grade 10-B", term: currentTerm._id, homeroomTeacher: admin._id, students: [omar._id] },
]);

// courses: free, linked to a class, and paid
const days = (n) => new Date(Date.now() + n * 24 * 3600 * 1000);
const [algebra, physics, chemistry, english, javascript] = await CourseModel.create([
  {
    title: "Algebra Basics",
    titleAr: "أساسيات الجبر",
    descriptionAr: "المتغيرات والمعادلات والقوانين من الصفر، مع أوراق عمل وواجب بعد كل محاضرة.",
    // lectures open one after the other
    sequential: true,
    description: "Variables, equations and formulas from zero, with worksheets and homework after each lecture.",
    category: "Math",
    teacher: teacher._id,
    cover: media("/images/courses/algebra.webp"),
    students: [sara._id],
  },
  {
    title: "Physics: Forces and Motion",
    titleAr: "الفيزياء: القوى والحركة",
    descriptionAr: "قوانين نيوتن وكيف تُحرّك القوى الأجسام، لطلاب الصف العاشر (ب).",
    description: "Newton's laws and how forces move things, for the students of Grade 10-B.",
    category: "Physics",
    teacher: teacher._id,
    classGroup: classes[1]._id,
    cover: media("/images/courses/physics.webp"),
  },
  {
    title: "Chemistry Essentials",
    titleAr: "أساسيات الكيمياء",
    descriptionAr: "الجدول الدوري والروابط الكيميائية خطوة بخطوة. المحاضرة الأولى مجانية.",
    description: "The periodic table and chemical bonds explained step by step. The first lecture is free.",
    category: "Chemistry",
    teacher: admin._id,
    price: 150,
    cover: media("/images/courses/chemistry.webp"),
  },
  {
    title: "English Grammar",
    titleAr: "قواعد اللغة الإنجليزية",
    descriptionAr: "الأزمنة التي تستخدمها كل يوم، مع أمثلة كثيرة.",
    description: "The tenses you use every day, with many example sentences.",
    category: "English",
    teacher: admin._id,
    cover: media("/images/courses/english.webp"),
  },
  {
    title: "JavaScript for Beginners",
    titleAr: "جافاسكريبت للمبتدئين",
    descriptionAr: "اكتب برامجك الأولى: المتغيرات والدوال وأداة الـ console.",
    description: "Write your first programs: variables, functions and the console.",
    category: "Programming",
    teacher: teacher._id,
    cover: media("/images/courses/javascript.webp"),
    students: [sara._id],
  },
]);

// lectures: video, audio and PDF, in order inside each course
const lecture = (course, order, fields) => ({
  course: course._id,
  order,
  category: course.category,
  user: course.teacher,
  ...fields,
});
const lessons = await PostModel.create([
  lecture(algebra, 1, {
    title: "Introduction to Algebra",
    description: "Variables, expressions and how to solve simple equations.",
    image: media("https://res.cloudinary.com/demo/video/upload/dog.mp4"),
    isFreePreview: true,
    chapters: [
      { time: 0, title: "What is algebra?" },
      { time: 3, title: "Variables" },
      { time: 7, title: "Our first equation" },
    ],
    attachments: [
      { title: "Algebra worksheet", file: media("https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf"), downloadable: true },
    ],
    assignment: { instructions: "Solve the 10 equations in the worksheet and upload your answers.", dueDate: days(7) },
    likes: [sara._id],
  }),
  lecture(algebra, 2, {
    title: "Solving Equations (audio summary)",
    description: "Listen to a short summary of the steps for solving any linear equation.",
    type: "audio",
    image: media("https://res.cloudinary.com/demo/video/upload/dog.mp3"),
    // each student may open it 3 times
    maxViews: 3,
  }),
  lecture(algebra, 3, {
    title: "Formula Sheet",
    description: "All the algebra formulas of this course on one page, to read or print.",
    type: "pdf",
    image: media("https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf"),
  }),
  lecture(physics, 1, {
    title: "Newton's Laws of Motion",
    description: "The three laws of motion explained with everyday examples.",
    image: media("https://res.cloudinary.com/demo/video/upload/elephants.mp4"),
    maxViews: 2,
    assignment: { instructions: "Write a one page summary of the three laws with your own examples.", dueDate: days(10) },
    likes: [omar._id],
  }),
  lecture(chemistry, 1, {
    title: "The Periodic Table",
    description: "How elements are grouped and what the table tells us.",
    image: media("https://res.cloudinary.com/demo/video/upload/sea_turtle.mp4"),
    isFreePreview: true,
  }),
  lecture(chemistry, 2, {
    title: "Chemical Bonds",
    description: "Ionic and covalent bonds, and why atoms join together.",
    image: media("https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4"),
    // can be bought alone, without the whole course
    price: 40,
  }),
  lecture(english, 1, {
    title: "Present Simple vs Present Continuous",
    description: "When to use each tense, with lots of example sentences.",
    image: media("https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4"),
    likes: [omar._id],
  }),
  lecture(javascript, 1, {
    title: "Your First JavaScript Program",
    description: "Variables, functions and printing to the console in JavaScript.",
    image: media("https://res.cloudinary.com/demo/video/upload/dog.mp4"),
    likes: [sara._id, omar._id],
  }),
]);
const [algebraIntro, , , newton, , , , jsFirst] = lessons;

// student answers to lecture assignments (files)
const answers = await PostStudentModel.create([
  {
    title: "Algebra homework answers",
    description: "My solutions to the equations from the algebra lesson.",
    category: "Math",
    lesson: algebraIntro._id,
    student: sara._id,
    file: media("https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf"),
    likes: [teacher._id],
  },
  {
    title: "Newton's laws summary",
    description: "A one page summary of the three laws with my own examples.",
    category: "Physics",
    lesson: newton._id,
    student: omar._id,
    file: media("https://res.cloudinary.com/demo/image/upload/sample.jpg"),
  },
]);

// comments from students on lectures
await CommentModel.create([
  { postId: algebraIntro._id, student: sara._id, studentname: sara.studentname, text: "Very clear explanation, thank you!" },
  { postId: newton._id, student: omar._id, studentname: omar.studentname, text: "Can you add more examples about the third law?" },
  { postId: jsFirst._id, student: sara._id, studentname: sara.studentname, text: "I wrote my first program!" },
]);

// comments from teachers on student answers
await StudentCommentModel.create([
  { postId: answers[0]._id, user: teacher._id, username: teacher.username, text: "Great work, all answers are correct." },
  { postId: answers[1]._id, user: teacher._id, username: teacher.username, text: "Good summary, add a diagram next time." },
]);

// wallets: Omar has 200 EGP (added by the admin), Sara starts at 0
const adminUser = await UserModel.findOne({ isAdmin: true });
await StudentModel.updateOne({ _id: omar._id }, { walletBalance: 160 });
await WalletTransactionModel.create({
  student: omar._id,
  amount: 200,
  balanceAfter: 200,
  type: "adjustment",
  note: "Opening balance (paid at the center)",
  by: adminUser._id,
});
// …and he bought "Chemical Bonds" alone (a sale for the teacher's dashboard)
const bonds = lessons.find((l) => l.title === "Chemical Bonds");
const bondsPurchase = await PurchaseModel.create({ student: omar._id, kind: "lesson", lesson: bonds._id, price: 40 });
await WalletTransactionModel.create({
  student: omar._id,
  amount: -40,
  balanceAfter: 160,
  type: "purchase",
  note: "Chemistry Essentials — Chemical Bonds",
  ref: bondsPurchase._id,
});
// a batch of 3 unused 100 EGP codes (same HMAC as services/codeService.js)
const codeHash = (code) =>
  createHmac("sha256", `${process.env.JWT_SECRET}:codes`).update(code.replace(/-/g, "")).digest("hex");
const sampleCodes = ["TEST-AAAA-2222", "TEST-BBBB-3333", "TEST-CCCC-4444"];
const batch = await CodeBatchModel.create({ name: "Sample cards", value: 100, count: sampleCodes.length, by: adminUser._id });
await RechargeCodeModel.create(
  sampleCodes.map((code) => ({ codeHash: codeHash(code), last4: code.slice(-4), value: 100, batch: batch._id }))
);
// Sara says she sent 150 EGP by Vodafone Cash; waiting for the admin
await PaymentRequestModel.create({
  student: sara._id,
  method: "vodafone",
  amount: 150,
  senderNumber: "01012345678",
  screenshot: { url: "https://res.cloudinary.com/demo/image/upload/sample.jpg", publicId: null, mimeType: "image/jpeg" },
});

// weekly timetable (Sunday = 0): Grade 10-B has Physics, Grade 10-A has Algebra
const [grade10A, grade10B] = classes;
await TimetableSlotModel.create([
  { classGroup: grade10B._id, course: physics._id, dayOfWeek: 0, startTime: "09:00", endTime: "10:30", room: "Room 4" },
  { classGroup: grade10B._id, course: physics._id, dayOfWeek: 2, startTime: "11:00", endTime: "12:00", meetingLink: "https://meet.google.com/abc-defg-hij" },
  { classGroup: grade10A._id, course: algebra._id, dayOfWeek: 1, startTime: "10:00", endTime: "11:00", room: "Room 2" },
]);
// sessions with attendance: Omar has 2 of 3 past Physics sessions (67%, under 75%)
const hoursFromNow = (h) => new Date(Date.now() + h * 3600 * 1000);
const mark = (student, status, by = teacher._id) => ({ student, status, markedBy: by, markedAt: new Date() });
await ClassSessionModel.create([
  { course: physics._id, title: "Physics — forces (1)", startsAt: hoursFromNow(-24 * 9), durationMinutes: 90, room: "Room 4", records: [mark(omar._id, "present")] },
  { course: physics._id, title: "Physics — forces (2)", startsAt: hoursFromNow(-24 * 6), durationMinutes: 60, records: [mark(omar._id, "late", null)] },
  { course: physics._id, title: "Physics — forces (3)", startsAt: hoursFromNow(-24 * 2), durationMinutes: 90, room: "Room 4", records: [mark(omar._id, "absent")] },
  // started 10 minutes ago, check-in still closed (the teacher opens it)
  { course: physics._id, title: "Physics — live revision", startsAt: hoursFromNow(-1 / 6), durationMinutes: 60, meetingLink: "https://meet.google.com/abc-defg-hij", recording: newton._id },
  { course: physics._id, title: "Physics — energy", startsAt: hoursFromNow(24 * 3), durationMinutes: 90, room: "Room 4" },
  { course: algebra._id, title: "Algebra — equations workshop", startsAt: hoursFromNow(-24 * 3), durationMinutes: 60, records: [mark(sara._id, "present")] },
  { course: algebra._id, title: "Algebra — revision", startsAt: hoursFromNow(-24), durationMinutes: 60, records: [mark(sara._id, "excused")] },
  { course: algebra._id, title: "Algebra — quiz prep", startsAt: hoursFromNow(48), durationMinutes: 60, room: "Room 2" },
]);

// progress + grades: Sara finished Algebra's first lecture and her answer got 9/10;
// Omar's Newton answer waits for the teacher
await LessonProgressModel.create({ student: sara._id, lesson: algebraIntro._id, course: algebra._id });
await PostStudentModel.updateOne(
  { _id: answers[0]._id },
  { grade: { score: 9, feedback: "Very good. Check question 7 again.", gradedBy: teacher._id, gradedAt: new Date() } }
);

// quizzes and an exam (phase 9)
const q = (text, type, options, correct, points = 1, explanation = "") => ({ text, type, options, correct, points, explanation });
await QuizModel.create([
  {
    course: javascript._id,
    lesson: jsFirst._id,
    title: "JavaScript basics check",
    description: "Four quick questions about your first program.",
    passPercent: 50,
    published: true,
    createdBy: teacher._id,
    questions: [
      q("Which keyword declares a variable that can't be reassigned?", "single", ["var", "let", "const", "static"], [2], 1, "const makes a binding that can't be reassigned."),
      q("Which of these print to the browser console?", "multi", ["console.log()", "console.error()", "print()", "alert()"], [0, 1], 2, "print() isn't JavaScript; alert() shows a popup."),
      q("JavaScript is the same language as Java.", "truefalse", ["True", "False"], [1], 1, "They only share part of the name."),
      q("What does typeof 42 return?", "single", ["\"number\"", "\"integer\"", "\"digit\"", "\"float\""], [0], 1),
    ],
  },
  {
    course: physics._id,
    lesson: newton._id,
    title: "Newton's laws quiz",
    passPercent: 60,
    maxAttempts: 3,
    shuffle: true,
    published: true,
    createdBy: teacher._id,
    questions: [
      q("An object at rest stays at rest unless a force acts on it. Which law is this?", "single", ["First law", "Second law", "Third law"], [0]),
      q("F = m × a is Newton's…", "single", ["First law", "Second law", "Third law"], [1]),
      q("Every action has an equal and opposite reaction.", "truefalse", ["True", "False"], [0]),
    ],
  },
  {
    course: physics._id,
    kind: "exam",
    title: "Physics midterm",
    description: "15 minutes, one attempt. Answers are shown after the exam closes.",
    passPercent: 50,
    timeLimitMinutes: 15,
    maxAttempts: 1,
    showAnswers: false,
    opensAt: days(-1),
    closesAt: days(7),
    published: true,
    createdBy: teacher._id,
    questions: [
      q("The unit of force is the…", "single", ["Joule", "Newton", "Watt", "Pascal"], [1], 2),
      q("Which quantities are vectors?", "multi", ["Velocity", "Mass", "Force", "Temperature"], [0, 2], 3),
      q("Friction always acts in the direction of motion.", "truefalse", ["True", "False"], [1], 1),
    ],
  },
  {
    course: algebra._id,
    title: "Algebra final (draft)",
    published: false,
    createdBy: teacher._id,
    questions: [q("Solve: x + 3 = 5", "single", ["1", "2", "3", "8"], [1])],
  },
]);
// Sara finished the JavaScript lecture: passing its quiz completes the course (certificate)
await LessonProgressModel.create({ student: sara._id, lesson: jsFirst._id, course: javascript._id });

// phase 10: a parent of both students, and report card notes for this term
const mona = await ParentModel.create({
  parentname: "Mona Hassan",
  email: "parent@academy.com",
  phone: "01098765432",
  password: await hash("Parent12345"),
  children: [sara._id, omar._id],
});
await ReportCommentModel.create([
  { student: sara._id, term: currentTerm._id, course: algebra._id, author: teacher._id, text: "Sara works carefully and hands her homework in on time. Keep it up!" },
  { student: sara._id, term: currentTerm._id, course: null, author: teacher._id, text: "A focused, polite student. Excellent start to the year." },
  { student: omar._id, term: currentTerm._id, course: physics._id, author: teacher._id, text: "Omar understands the ideas but missed some sessions; please make sure he attends." },
]);

// phase 11: admission applications waiting for the admin
await ApplicationModel.create([
  {
    firstName: "Youssef",
    middleName: "Mahmoud",
    lastName: "Adel",
    city: "Cairo",
    address: "12 Tahrir St, Dokki",
    phone: "01155556666",
    email: "youssef@example.com",
    subjects: ["Math", "Physics"],
    wantedClass: classes[0]._id,
    message: "I'm in grade 10 and want to join this term. Are there evening sessions?",
  },
  {
    firstName: "Nour",
    lastName: "Samir",
    city: "Giza",
    phone: "01277778888",
    email: "nour@example.com",
    subjects: ["English"],
    status: "reviewing",
    adminNotes: "Called her mother on Sunday; placement test on Tuesday.",
    createdAt: days(-3),
  },
  {
    firstName: "Karim",
    lastName: "Fathy",
    phone: "01522223333",
    email: "karim@example.com",
    subjects: ["Chemistry"],
    status: "rejected",
    rejectReason: "Grade 12 classes are full this term; please apply again next term.",
    decidedBy: admin._id,
    decidedAt: days(-1),
    createdAt: days(-6),
  },
]);

// tuition (phase 6, second part): a fee plan per class and one invoice per student.
// Sara paid the first half and has a siblings discount; Omar paid the first
// installment in cash and is late on the second one.
const day = (n) => { const d = days(n); d.setUTCHours(0, 0, 0, 0); return d; };
const [planA, planB] = await FeePlanModel.create([
  {
    name: "Term 1 tuition",
    term: currentTerm._id,
    classGroup: classes[0]._id,
    installments: [
      { label: "First half", amount: 1500, dueDate: day(-50) },
      { label: "Second half", amount: 1500, dueDate: day(30) },
    ],
    total: 3000,
    note: "Books and lab materials included.",
    by: admin._id,
    issuedAt: day(-60),
  },
  {
    name: "Term 1 tuition",
    term: currentTerm._id,
    classGroup: classes[1]._id,
    installments: [
      { label: "Installment 1", amount: 1000, dueDate: day(-50) },
      { label: "Installment 2", amount: 1000, dueDate: day(-10) },
      { label: "Installment 3", amount: 1000, dueDate: day(30) },
    ],
    total: 3000,
    by: admin._id,
    issuedAt: day(-60),
  },
]);
const [saraInvoice, omarInvoice] = await InvoiceModel.create([
  { number: "INV-2026-00001", student: sara._id, plan: planA._id, term: currentTerm._id, classGroup: classes[0]._id, title: planA.name, installments: planA.installments, total: 3000, discount: 300, discountNote: "Siblings discount", paid: 1500, by: admin._id },
  { number: "INV-2026-00002", student: omar._id, plan: planB._id, term: currentTerm._id, classGroup: classes[1]._id, title: planB.name, installments: planB.installments, total: 3000, paid: 1000, by: admin._id },
]);
await ReceiptModel.create([
  { number: "RCT-2026-00001", invoice: saraInvoice._id, student: sara._id, amount: 1500, method: "instapay", reference: "IP-55120", by: admin._id, createdAt: day(-52) },
  { number: "RCT-2026-00002", invoice: omarInvoice._id, student: omar._id, amount: 1000, method: "cash", by: admin._id, createdAt: day(-51) },
]);
await CounterModel.create([
  { _id: `INV-${new Date().getFullYear()}`, seq: 2 },
  { _id: `RCT-${new Date().getFullYear()}`, seq: 2 },
]);

// phase 12: a teacher's answer to Omar's question, announcements, two
// conversations and some notifications in each bell
const hoursAgo = (n) => new Date(Date.now() - n * 3600 * 1000);
await CommentModel.updateOne(
  { postId: newton._id, student: omar._id },
  {
    $push: {
      replies: {
        author: { kind: "user", id: teacher._id, name: teacher.username },
        staff: true,
        text: "Sure! A rocket pushes gas down and the gas pushes the rocket up. I'll add two more examples in the next lecture.",
        createdAt: hoursAgo(20),
      },
    },
  }
);
await AnnouncementModel.create([
  { course: physics._id, author: teacher._id, title: "Midterm next week", body: "The Physics midterm opens next Sunday at 9:00. It covers Newton's laws and motion. 15 minutes, one attempt.", pinned: true, createdAt: hoursAgo(30) },
  { course: algebra._id, author: teacher._id, title: "Homework reminder", body: "Please hand in the first homework before the next class.", createdAt: hoursAgo(5) },
]);

const pair = (a, b) => [a, b].sort().join("|");
const [monaChat, saraChat] = await ConversationModel.create([
  {
    pair: pair(`parent:${mona._id}`, `user:${teacher._id}`),
    participants: [
      { kind: "parent", id: mona._id, lastReadAt: hoursAgo(26) },
      { kind: "user", id: teacher._id, lastReadAt: hoursAgo(3) },
    ],
    lastMessage: { text: "He missed two Physics classes this month. Please make sure he watches the recordings.", kind: "user", id: teacher._id, at: hoursAgo(3) },
  },
  {
    pair: pair(`student:${sara._id}`, `user:${teacher._id}`),
    participants: [
      { kind: "student", id: sara._id, lastReadAt: hoursAgo(1) },
      { kind: "user", id: teacher._id, lastReadAt: hoursAgo(1) },
    ],
    lastMessage: { text: "Yes, the second homework is optional.", kind: "user", id: teacher._id, at: hoursAgo(2) },
  },
]);
await MessageModel.create([
  { conversation: monaChat._id, sender: { kind: "parent", id: mona._id }, text: "Good evening, how is Omar doing in Physics?", createdAt: hoursAgo(27) },
  { conversation: monaChat._id, sender: { kind: "user", id: teacher._id }, text: "He missed two Physics classes this month. Please make sure he watches the recordings.", createdAt: hoursAgo(3) },
  { conversation: saraChat._id, sender: { kind: "student", id: sara._id }, text: "Is the second Algebra homework required?", createdAt: hoursAgo(4) },
  { conversation: saraChat._id, sender: { kind: "user", id: teacher._id }, text: "Yes, the second homework is optional.", createdAt: hoursAgo(2) },
]);

const note = (kind, recipient, type, data, link, ago, read = false) => ({
  kind, recipient, type, data, link, createdAt: hoursAgo(ago), updatedAt: hoursAgo(ago), readAt: read ? hoursAgo(ago - 0.5) : null,
});
await NotificationModel.create([
  note("student", sara._id, "grade", { lecture: algebraIntro.title, score: 9, max: 10 }, `/posts/student-post-details/${answers[0]._id}`, 48, true),
  note("student", sara._id, "announcement", { course: algebra.title, title: "Homework reminder" }, `/courses/${algebra._id}#announcements`, 5),
  note("student", omar._id, "reply", { name: teacher.username, lecture: newton.title }, `/posts/details/${newton._id}#comments`, 20),
  note("student", omar._id, "announcement", { course: physics.title, title: "Midterm next week" }, `/courses/${physics._id}#announcements`, 30),
  note("student", omar._id, "absence", { course: physics.title, date: hoursAgo(50).toISOString() }, "/my-attendance", 49),
  note("parent", mona._id, "absence", { course: physics.title, date: hoursAgo(50).toISOString(), child: omar.studentname }, "/parent", 49),
  note("parent", mona._id, "invoiceOverdue", { title: planB.name, amount: 1000, date: day(-20).toISOString(), child: omar.studentname }, "/parent", 24),
  note("parent", mona._id, "message", { name: teacher.username }, `/messages?c=${monaChat._id}`, 3),
  note("user", teacher._id, "question", { student: omar.studentname, lecture: newton.title }, `/posts/details/${newton._id}#comments`, 22, true),
  note("user", teacher._id, "digest", { count: 1 }, "/teacher-dashboard", 10),
  note("user", admin._id, "paymentRequest", { student: sara.studentname, amount: 150 }, "/admin-dashboard/payments", 12),
]);

// phase 13: account activity. Sara looks normal; Omar's account looks shared
// (4 networks today, two lectures opened from two places 5 minutes apart, the
// device limit hit once)
const minutesAgo = (n) => new Date(Date.now() - n * 60 * 1000);
const phone = { deviceId: "seed-omar-phone-000001", label: "Chrome on Android" };
const laptop = { deviceId: "seed-omar-laptop-00001", label: "Edge on Windows" };
await ActivityModel.create([
  { student: sara._id, event: "login", ip: "41.33.10.5", deviceId: "seed-sara-laptop-00001", label: "Chrome on Windows", createdAt: minutesAgo(300) },
  { student: sara._id, event: "play", ip: "41.33.10.5", deviceId: "seed-sara-laptop-00001", label: "Chrome on Windows", lesson: algebraIntro._id, createdAt: minutesAgo(290) },
  { student: omar._id, event: "login", ip: "197.45.1.20", ...phone, createdAt: minutesAgo(240) },
  { student: omar._id, event: "login", ip: "156.200.7.9", ...laptop, createdAt: minutesAgo(180) },
  { student: omar._id, event: "deviceLimit", ip: "102.40.3.3", deviceId: "seed-omar-tablet-00001", label: "Safari on iPad", createdAt: minutesAgo(120) },
  { student: omar._id, event: "play", ip: "197.45.1.20", ...phone, lesson: newton._id, createdAt: minutesAgo(65) },
  { student: omar._id, event: "play", ip: "156.200.7.9", ...laptop, lesson: newton._id, createdAt: minutesAgo(60) },
  { student: omar._id, event: "login", ip: "41.235.88.1", ...phone, createdAt: minutesAgo(30) },
]);

console.log("Sample data added:");
console.log("  admin    admin@academy.com    / Admin12345");
console.log("  teacher  teacher@academy.com  / Teacher12345");
console.log("  assistant assistant@academy.com / Assistant12345  (assistant of Mr Ahmed)");
console.log("  waiting  pending@academy.com  / Pending12345  (can't log in until the admin approves)");
console.log("  student  student@academy.com  / Student12345");
console.log("  student  omar@academy.com     / Student12345");
console.log("  parent   parent@academy.com   / Parent12345   (Mona: mother of Sara and Omar)");
console.log("  applications: Youssef (new, wants Grade 10-A), Nour (reviewing), Karim (rejected)");
console.log(`  ${subjects.length} subjects, 5 courses (Chemistry is paid: 150 EGP), ${lessons.length} lectures, ${answers.length} student answers, 5 comments`);
console.log("  Sara is enrolled in Algebra + JavaScript; Omar gets Physics through Grade 10-B");
console.log("  quizzes: JavaScript basics check (Sara: pass it → certificate), Newton's laws quiz, Physics midterm (15 min exam), Algebra draft");
console.log("  Algebra is sequential (Sara finished lecture 1, its answer graded 9/10); Omar's answer waits for a grade");
console.log(`  wallets: Omar 160 EGP (bought Chemical Bonds for 40), Sara 0 (one Vodafone Cash request of 150 EGP waiting); Chemical Bonds sold alone for 40 EGP`);
console.log(`  recharge codes (100 EGP each): ${sampleCodes.join("  ")}`);
console.log("  timetable: Grade 10-B Physics Sun 09:00 + Tue 11:00, Grade 10-A Algebra Mon 10:00; 8 sessions (Omar at 67% in Physics)");
console.log("  tuition: Term 1 plans for both classes; Sara paid 1500 of 2700 (300 discount), Omar paid 1000 of 3000 and is 1000 late");
console.log("  messages: Mona ↔ Mr Ahmed about Omar (1 unread for Mona), Sara ↔ Mr Ahmed; announcements in Physics (pinned) + Algebra; Omar's Newton question answered");
console.log("  notifications: some in every bell (Sara, Omar, Mona, Mr Ahmed, admin)");
console.log("  activity: Omar looks like a shared account (4 networks today, two places at once, device limit hit) → admin Reports › Suspicious");
console.log(`  2 terms (current: ${currentTerm.name}), ${classes.length} classes: Grade 10-A (Sara), Grade 10-B (Omar)`);
await mongoose.disconnect();
