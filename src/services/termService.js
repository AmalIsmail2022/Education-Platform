import { json, readJson } from "@/lib/http";
import {
  TermModel,
  ClassGroupModel,
  validateCreateTerm,
  validateUpdateTerm,
} from "@/models";

// terms newest first, each with how many classes it has
async function termsWithCounts() {
  const terms = await TermModel.find().sort({ startDate: -1 }).lean();
  const counts = await ClassGroupModel.aggregate([{ $group: { _id: "$term", n: { $sum: 1 } } }]);
  const byTerm = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
  return terms.map((term) => ({ ...term, classesCount: byTerm[String(term._id)] ?? 0 }));
}

/**---------------------------------------------------------------
 * @desc    get all terms
 * @route   /api/v1/terms
 * @method  GET
 * @access  private (teachers and admin)
 ----------------------------------------------------------------*/
export async function getAllTerms() {
  return json(await termsWithCounts());
}

/**---------------------------------------------------------------
 * @desc    create a term (the first one becomes the current term)
 * @route   /api/v1/terms
 * @method  POST
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function createTerm({ request }) {
  const body = await readJson(request);
  const { error } = validateCreateTerm(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  if (await TermModel.exists({ name: body.name.trim() })) {
    return json({ message: "a term with this name already exists" }, 400);
  }
  const isFirst = (await TermModel.countDocuments()) === 0;
  const isCurrent = isFirst || body.isCurrent === true;
  if (isCurrent) {
    await TermModel.updateMany({}, { isCurrent: false });
  }
  await TermModel.create({
    name: body.name,
    startDate: body.startDate,
    endDate: body.endDate,
    isCurrent,
  });
  return json({ message: "term created", terms: await termsWithCounts() }, 201);
}

/**---------------------------------------------------------------
 * @desc    rename a term or change its dates
 * @route   /api/v1/terms/:id
 * @method  PUT
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function updateTerm({ request, params }) {
  const body = await readJson(request);
  const { error } = validateUpdateTerm(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  const term = await TermModel.findById(params.id);
  if (!term) {
    return json({ message: "term not found" }, 404);
  }
  if (body.name && (await TermModel.exists({ name: body.name.trim(), _id: { $ne: term._id } }))) {
    return json({ message: "a term with this name already exists" }, 400);
  }
  if (body.name) term.name = body.name;
  term.startDate = body.startDate;
  term.endDate = body.endDate;
  await term.save();
  return json({ message: "term updated", terms: await termsWithCounts() });
}

/**---------------------------------------------------------------
 * @desc    make a term the current one
 * @route   /api/v1/terms/current/:id
 * @method  PUT
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function setCurrentTerm({ params }) {
  if (!(await TermModel.exists({ _id: params.id }))) {
    return json({ message: "term not found" }, 404);
  }
  await TermModel.updateMany({ _id: { $ne: params.id } }, { isCurrent: false });
  await TermModel.updateOne({ _id: params.id }, { isCurrent: true });
  return json({ message: "current term changed", terms: await termsWithCounts() });
}

/**---------------------------------------------------------------
 * @desc    delete a term that has no classes
 * @route   /api/v1/terms/:id
 * @method  DELETE
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function deleteTerm({ params }) {
  const term = await TermModel.findById(params.id);
  if (!term) {
    return json({ message: "term not found" }, 404);
  }
  if (await ClassGroupModel.exists({ term: term._id })) {
    return json({ message: "this term has classes, delete them first" }, 400);
  }
  await term.deleteOne();
  // keep one current term when the current one is deleted
  if (term.isCurrent) {
    const latest = await TermModel.findOne().sort({ startDate: -1 });
    if (latest) await TermModel.updateOne({ _id: latest._id }, { isCurrent: true });
  }
  return json({ message: "term deleted", terms: await termsWithCounts() });
}
