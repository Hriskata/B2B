import { LEVEL_LABEL, levelOf, type AdminKind, type AdminLevel, type AdminRole } from "@/lib/permissions";
import { StatusIcon } from "../inquiries/status-look";
import { setAdminRoleAction } from "../manage-actions";

// Another admin's role. Shown to owners only; the action checks it again.
export function RoleForm({ admin }: { admin: { id: string; role: AdminRole; kind: AdminKind } }) {
  return (
    <form action={setAdminRoleAction} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="adminId" value={admin.id} />
      <div className="flex flex-col gap-1">
        <label htmlFor={`role-${admin.id}`} className="text-sm font-medium">
          Роля
        </label>
        <select
          id={`role-${admin.id}`}
          key={levelOf(admin)}
          name="role"
          defaultValue={levelOf(admin)}
          className="input"
        >
          {(Object.keys(LEVEL_LABEL) as AdminLevel[]).map((level) => (
            <option key={level} value={level}>
              {LEVEL_LABEL[level]}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" className="btn btn-tonal">
        <StatusIcon name="confirmed" />
        Запази ролята
      </button>
    </form>
  );
}
