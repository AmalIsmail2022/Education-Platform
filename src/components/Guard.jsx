"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import useHydrated from "@/utils/useHydrated";
import PageLoader from "@/components/loader/PageLoader";

// who may open a page; anyone else is sent to the home page
const rules = {
  guestTeacher: ({ user }) => !user, // teacher login / register
  guestStudent: ({ student }) => !student, // student login
  guestParent: ({ parent }) => !parent, // parent login
  teacher: ({ user }) => !!user,
  publisher: ({ user }) => !!user && user.role !== "assistant", // teachers who may post lessons
  student: ({ student }) => !!student,
  member: ({ user, student }) => !!user || !!student, // anyone logged in
  admin: ({ user }) => !!user?.isAdmin,
  parent: ({ parent }) => !!parent,
  // teachers, students and parents (the API decides what each may see)
  anyone: ({ user, student, parent }) => !!user || !!student || !!parent,
};

export default function Guard({ allow, children }) {
  const router = useRouter();
  const { user, ready: userReady } = useSelector((state) => state.auth);
  const { student, ready: studentReady } = useSelector((state) => state.authstudent);
  const { parent, ready: parentReady } = useSelector((state) => state.authparent);
  const hydrated = useHydrated();
  const ready = hydrated && userReady && studentReady && parentReady;
  const allowed = ready && rules[allow]({ user, student, parent });

  useEffect(() => {
    if (ready && !allowed) router.replace("/");
  }, [ready, allowed, router]);

  // the logo loader while the saved login is read (or before redirecting)
  return allowed ? children : <PageLoader />;
}
