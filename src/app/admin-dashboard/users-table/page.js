import Guard from "@/components/Guard";
import { UsersTable } from "@/views/admin/Tables";

// admin-only (the Guard waits for the saved login), never instant by design
export const instant = false;

export default function Page() {
  return (
    <Guard allow="admin">
      <UsersTable />
    </Guard>
  );
}
