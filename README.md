# Al-Manhaj — online school platform

A full-stack platform for an Egyptian private school or tutoring academy. Students take video courses, quizzes and homework. Teachers run classes, timetables and attendance. Parents follow their children's grades and report cards. An admin manages the whole school.

The site is bilingual (English and Arabic with full right-to-left layout) and supports light and dark mode.

> **Portfolio copy.** This repository is a read-only showcase of the code. The payments module (card payments, wallet, recharge codes, invoices and tuition fees) has been removed. Some screens and services still link to it, so this copy is not meant to run as-is.

![Home page](docs/screenshots/home.webp)

## Screenshots

All screenshots use demo data.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/home-arabic.webp" alt="Home page in Arabic, right-to-left"><br><sub>Arabic, right-to-left layout</sub></td>
    <td width="50%"><img src="docs/screenshots/home-dark.webp" alt="Home page in dark mode"><br><sub>Dark mode</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/admin-dashboard.webp" alt="Admin dashboard"><br><sub>Admin dashboard</sub></td>
    <td><img src="docs/screenshots/admin-teachers-arabic.webp" alt="Admin teachers table in Arabic"><br><sub>Admin: teacher approval and roles (Arabic)</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/teacher-dashboard.webp" alt="Teacher dashboard"><br><sub>Teacher dashboard</sub></td>
    <td><img src="docs/screenshots/teacher-timetable.webp" alt="Teacher weekly timetable in dark mode"><br><sub>Weekly timetable (dark mode)</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/courses.webp" alt="Courses catalogue"><br><sub>Course catalogue</sub></td>
    <td><img src="docs/screenshots/login.webp" alt="Login page"><br><sub>Login for students, teachers and parents</sub></td>
  </tr>
</table>

<p>
  <img src="docs/screenshots/mobile-home.webp" alt="Home page on a phone" width="260">
  &nbsp;
  <img src="docs/screenshots/mobile-admin.webp" alt="Admin dashboard on a phone, in Arabic" width="260">
</p>
<sub>On a phone: home page and the admin dashboard in Arabic</sub>

## Tech stack

| Layer | Tools |
|---|---|
| Framework | Next.js 16 (App Router), React 19 |
| State | Redux Toolkit, React Redux |
| Database | MongoDB with Mongoose |
| API | Next.js route handlers (about 100 REST endpoints under `/api/v1`) |
| Auth | JWT, bcrypt password hashing, role-based guards |
| Validation | Joi |
| Media | Cloudinary (images, video, audio, PDF) |
| Email | Nodemailer (password reset, notifications) |
| UI | Hand-written CSS (no UI kit), Bootstrap Icons, Motion, Lottie |

## Features

**Students**
- Video, audio and PDF lectures with resume, speed control and chapters
- Quizzes with instant grading, homework uploads and certificates on completion
- Weekly timetable, monthly calendar, check-in codes and attendance history
- Report card per term, messages with teachers, notifications

**Teachers and assistants**
- Create courses and lectures, grade homework, run quizzes
- Gradebook and attendance per course, students under 75% attendance
- Course announcements and comments

**Parents**
- One account for several children: grades, attendance and report cards

**Admin**
- Dashboard of the whole school: teachers (approval and roles), students, parents
- Terms, classes and subjects
- Admission applications (review, accept or reject)
- Reports: attendance by class, at-risk students, suspicious account activity, CSV exports

**Content protection**
- Per-student device limit, a personal watermark on lectures, short-lived media links and detection of shared accounts

## Project structure

```
src/
  app/          pages (App Router) and API routes (app/api/v1)
  views/        page-level React components, grouped by area
  components/   shared UI (header, footer, page band, cards …)
  services/     business logic used by the API routes
  models/       Mongoose models and Joi validation
  lib/          auth, database, mail, rate limiting, helpers
  redux/        store, slices and API calls
  i18n/         English and Arabic strings
scripts/seed.mjs   demo data (test accounts only)
```

## Notes

- Secrets are read from environment variables. `.env.example` lists the names with no values.
- `scripts/seed.mjs` creates demo accounts with test passwords for local use only.
