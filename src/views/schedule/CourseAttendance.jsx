"use client";
import { useParams } from "next/navigation";
import { CourseAttendancePage } from "./SchedulePages";

export default function CourseAttendance() {
  const { id } = useParams();
  return <CourseAttendancePage courseId={id} />;
}
