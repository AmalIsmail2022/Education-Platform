import Guard from "@/components/Guard";
import { TeacherCommentsTable } from "@/views/admin/Tables";

// admin-only (the Guard waits for the saved login), never instant by design
export const instant = false;

export default function Page() {
  return (
    <Guard allow="admin">
      <TeacherCommentsTable />
    </Guard>
  );
}
