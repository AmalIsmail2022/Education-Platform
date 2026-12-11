import { json, readJson } from "@/lib/http";
import { CategoryModel, validateCreateCategory } from "@/models";

/**---------------------------------------------------------------
 * @desc    create new category
 * @route   /api/v1/categories
 * @method  POST
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function createCategory({ request, auth: user }) {
  const body = await readJson(request);
  const { error } = validateCreateCategory(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  const category = await CategoryModel.create({
    title: body.title,
    titleAr: body.titleAr ?? "",
    user: user.id,
  });
  return json(category, 201);
}

/**---------------------------------------------------------------
 * @desc    get all categories
 * @route   /api/v1/categories
 * @method  GET
 * @access  public
 ----------------------------------------------------------------*/
export async function getAllCategories() {
  const categories = await CategoryModel.find();
  return json(categories);
}

/**---------------------------------------------------------------
 * @desc    delete one category
 * @route   /api/v1/categories/:id
 * @method  DELETE
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function deleteOneCategory({ params }) {
  const category = await CategoryModel.findById(params.id);
  if (!category) {
    return json({ message: "category not found" }, 404);
  }
  await CategoryModel.findByIdAndDelete(params.id);
  return json({
    message: "category has been deleted",
    categoryId: category._id,
  });
}
