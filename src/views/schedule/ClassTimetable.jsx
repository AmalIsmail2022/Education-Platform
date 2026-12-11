"use client";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";
import { useT } from "@/i18n";
import { confirmDelete } from "@/utils/swal";
import { WeekGrid, useSchedule } from "./parts";
import { addSlot, fetchClassSlots, removeSlot } from "@/redux/apiCalls/scheduleApicalls";
import { fetchCourses } from "@/redux/apiCalls/courseApicalls";

const empty = { course: "", dayOfWeek: "0", startTime: "09:00", endTime: "10:00", room: "", meetingLink: "" };

// admin: a class's weekly timetable on its class page
export default function ClassTimetable({ classId }) {
  const t = useT();
  const dispatch = useDispatch();
  const { dayName } = useSchedule();
  const slots = useSelector((state) => state.schedule.classSlots);
  const { courses } = useSelector((state) => state.course);
  const [form, setForm] = useState(empty);
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  useEffect(() => {
    dispatch(fetchClassSlots(classId));
    dispatch(fetchCourses({}));
  }, [dispatch, classId]);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.course) return toast.error(t("lecture.courseRequired"));
    if (form.endTime <= form.startTime) return toast.error(t("schedule.endAfterStart"));
    const ok = await dispatch(addSlot({ ...form, classGroup: classId, dayOfWeek: Number(form.dayOfWeek) }));
    if (ok) setForm((f) => ({ ...empty, course: f.course }));
  };
  const remove = (slot) =>
    confirmDelete(`${slot.course?.title} · ${dayName(slot.dayOfWeek)} ${slot.startTime}`, t("schedule.removeSlot")).then(
      (ok) => ok && dispatch(removeSlot(slot._id, classId))
    );

  return (
    <div className="add-category" style={{ marginTop: 20 }}>
      <h2 className="add-category-title">{t("schedule.classTimetable")}</h2>
      <WeekGrid slots={slots.filter((s) => String(s.classGroup) === classId)} onRemove={remove} showClass={false} />
      <form onSubmit={submit} className="schedule-form" style={{ marginTop: 12 }}>
        <label>
          {t("col.course")}
          <select value={form.course} onChange={set("course")}>
            <option value="">—</option>
            {courses.map((c) => (
              <option key={c._id} value={c._id}>
                {c.title} ({c.teacher?.username})
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("schedule.day")}
          <select value={form.dayOfWeek} onChange={set("dayOfWeek")}>
            {[0, 1, 2, 3, 4, 5, 6].map((d) => (
              <option key={d} value={d}>
                {dayName(d)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("schedule.from")}
          <input type="time" value={form.startTime} onChange={set("startTime")} />
        </label>
        <label>
          {t("schedule.to")}
          <input type="time" value={form.endTime} onChange={set("endTime")} />
        </label>
        <label>
          {t("schedule.room")}
          <input value={form.room} onChange={set("room")} />
        </label>
        <label>
          {t("schedule.meetingLink")}
          <input value={form.meetingLink} onChange={set("meetingLink")} className="ltr" placeholder="https://..." />
        </label>
        <button className="add-category-btn">{t("schedule.addSlot")}</button>
      </form>
    </div>
  );
}
