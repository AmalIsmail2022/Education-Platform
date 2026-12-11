"use client";
import { useState } from "react";
import "./updateprofile.css";
import { useDispatch } from "react-redux";
import { toast } from "react-toastify";
import { useT } from "@/i18n";

// teacher (nameField "username") or student (nameField "studentname", withPhone) profile edit
export default function UpdateProfileForm({ profile, nameField, updateAction, close, withPhone = false }) {
  const dispatch = useDispatch();
  const t = useT();
  const [name, setName] = useState(profile[nameField] ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [password, setPassword] = useState("");

  const formSubmitHandler = (e) => {
    e.preventDefault();
    const updated = { [nameField]: name, bio };
    if (withPhone) {
      if (!/^01[0125][0-9]{8}$/.test(phone.trim()))
        return toast.error(t("auth.phoneInvalid"));
      updated.phone = phone.trim();
    }
    if (password.trim() !== "") {
      updated.password = password;
    }
    dispatch(updateAction(profile._id, updated));
    close();
  };

  return (
    <div className="update-profile">
      <form onSubmit={formSubmitHandler} className="update-profile-form">
        <abbr title={t("common.close")}>
          <i onClick={close} className="bi bi-x-circle-fill update-profile-form-close"></i>
        </abbr>
        <h1 className="update-profile-title">{t("profile.updateTitle")}</h1>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          type="text"
          placeholder={t("profile.namePh")}
          className="update-profile-input"
        />
        <input
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          type="text"
          placeholder={t("profile.bioPh")}
          className="update-profile-input"
        />
        {withPhone && (
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            type="tel"
            inputMode="numeric"
            placeholder={t("profile.phonePh")}
            className="update-profile-input"
          />
        )}
        <input
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          type="password"
          placeholder={t("profile.newPasswordPh")}
          className="update-profile-input"
        />
        <button type="submit" className="update-profile-btn">
          {t("common.update")}
        </button>
      </form>
    </div>
  );
}
