"use client";
import { useEffect, useState } from "react";
import "./updatepost.css";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";
import { fetchCategories } from "@/redux/apiCalls/categoryApicalls";
import { useT } from "@/i18n";

// edit title/subject/description of a lesson or an answer; updateAction does the request
export default function UpdatePostForm({ post, setUpdatePost, updateAction, heading }) {
  const dispatch = useDispatch();
  const t = useT();
  const { categories } = useSelector((state) => state.category);

  const [title, setTitle] = useState(post.title);
  const [description, setDescription] = useState(post.description);
  const [category, setCategory] = useState(post.category);

  const formSubmitHandler = (e) => {
    e.preventDefault();
    if (title.trim() === "") return toast.error(t("create.titleRequired"));
    if (category.trim() === "") return toast.error(t("create.subjectRequired"));
    if (description.trim() === "") return toast.error(t("create.descRequired"));
    dispatch(updateAction({ title, category, description }, post._id));
    setUpdatePost(false);
  };

  useEffect(() => {
    dispatch(fetchCategories());
  }, [dispatch]);

  return (
    <div className="update-post">
      <form onSubmit={formSubmitHandler} className="update-post-form">
        <abbr title={t("common.close")}>
          <i
            onClick={() => setUpdatePost(false)}
            className="bi bi-x-circle-fill update-post-form-close"
          ></i>
        </abbr>
        <h1 className="update-post-title">{heading}</h1>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          type="text"
          className="update-post-input"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="update-post-input"
        >
          <option disabled value="">
            {t("common.selectSubject")}
          </option>
          {categories?.map((category) => (
            <option key={category._id} value={category.title}>
              {category.title}
            </option>
          ))}
        </select>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="update-post-textarea"
          rows="5"
        ></textarea>
        <button type="submit" className="update-post-btn">
          {t("common.update")}
        </button>
      </form>
    </div>
  );
}
