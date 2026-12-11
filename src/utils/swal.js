import { t } from "@/i18n/core";

// sweetalert uses `window` when imported, so it is loaded on first use
export default async function swal(options) {
  const { default: sweetalert } = await import("sweetalert");
  return sweetalert({ buttons: t("common.ok"), ...options });
}

export function confirmDelete(text, title = t("common.areYouSure")) {
  return swal({
    title,
    text,
    icon: "warning",
    buttons: [t("common.cancel"), t("common.delete")],
    dangerMode: true,
  });
}

// "are you sure?" with a custom confirm button (resetting devices, ...)
export function confirmAction(text, okLabel, title = t("common.areYouSure")) {
  return swal({ title, text, icon: "warning", buttons: [t("common.cancel"), okLabel], dangerMode: true });
}
