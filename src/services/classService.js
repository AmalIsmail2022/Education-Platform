import { json, readJson } from "@/lib/http";
import {
  ClassGroupModel,
  TimetableSlotModel,
  TermModel,
  UserModel,
  StudentModel,
  validateCreateClass,
  validateUpdateClass,
  validateClassStudents,
} from "@/models";

const TEACHER_FIELDS = "username profilePhoto";
const STUDENT_FIELDS = "studentname email phone profilePhoto";

// the homeroom teacher must be an approved teacher (or the admin); "" / null clears it
async function checkTeacher(id) {
  if (!id) return { ok: true, value: null };
  const teacher = await UserModel.findById(id);
  const ok = teacher && (teacher.isAdmin || (teacher.isApproved && teacher.role === "teacher"));
  return { ok, value: ok ? teacher._id : null };
}

async function nameTaken(term, name, exceptId) {
  return ClassGroupModel.exists({
    term,
    name: name.trim(),
    ...(exceptId ? { _id: { $ne: exceptId } } : {}),
  });
}

function fullClass(id) {
  return ClassGroupModel.findById(id)
    .populate("term", "name startDate endDate isCurrent")
    .populate("homeroomTeacher", TEACHER_FIELDS)
    .populate("students", STUDENT_FIELDS);
}

// the student's class in the current term, or null (used by the student profile)
export async function currentClassOf(studentId) {
  const term = await TermModel.findOne({ isCurrent: true });
  if (!term) return null;
  const group = await ClassGroupModel.findOne({ term: term._id, students: studentId })
    .populate("homeroomTeacher", "username")
    .lean();
  if (!group) return null;
  return {
    _id: group._id,
    name: group.name,
    term: { _id: term._id, name: term.name },
    homeroomTeacher: group.homeroomTeacher,
  };
}

/**---------------------------------------------------------------
 * @desc    classes of a term (?term=id, default the current term)
 * @route   /api/v1/classes
 * @method  GET
 * @access  private (teachers and admin)
 ----------------------------------------------------------------*/
export async function getClasses({ request }) {
  const termId = request.nextUrl.searchParams.get("term");
  const term = termId
    ? await TermModel.findById(termId).catch(() => null)
    : await TermModel.findOne({ isCurrent: true });
  if (!term) {
    return json({ term: null, classes: [] });
  }
  const classes = await ClassGroupModel.find({ term: term._id })
    .sort({ name: 1 })
    .populate("homeroomTeacher", TEACHER_FIELDS)
    .lean();
  return json({
    term,
    classes: classes.map(({ students, ...group }) => ({ ...group, studentsCount: students.length })),
  });
}

/**---------------------------------------------------------------
 * @desc    create a class in a term
 * @route   /api/v1/classes
 * @method  POST
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function createClass({ request }) {
  const body = await readJson(request);
  const { error } = validateCreateClass(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  if (!(await TermModel.exists({ _id: body.term }))) {
    return json({ message: "term not found" }, 404);
  }
  if (await nameTaken(body.term, body.name)) {
    return json({ message: "a class with this name already exists in this term" }, 400);
  }
  const teacher = await checkTeacher(body.homeroomTeacher);
  if (!teacher.ok) {
    return json({ message: "choose an approved teacher" }, 400);
  }
  const group = await ClassGroupModel.create({
    name: body.name,
    term: body.term,
    homeroomTeacher: teacher.value,
  });
  return json({ message: "class created", class: await fullClass(group._id) }, 201);
}

/**---------------------------------------------------------------
 * @desc    one class with its students
 * @route   /api/v1/classes/:id
 * @method  GET
 * @access  private (teachers and admin)
 ----------------------------------------------------------------*/
export async function getOneClass({ params }) {
  const group = await fullClass(params.id);
  if (!group) {
    return json({ message: "class not found" }, 404);
  }
  return json(group);
}

/**---------------------------------------------------------------
 * @desc    rename a class or change its homeroom teacher
 * @route   /api/v1/classes/:id
 * @method  PUT
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function updateClass({ request, params }) {
  const body = await readJson(request);
  const { error } = validateUpdateClass(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  const group = await ClassGroupModel.findById(params.id);
  if (!group) {
    return json({ message: "class not found" }, 404);
  }
  if (body.name !== undefined) {
    if (await nameTaken(group.term, body.name, group._id)) {
      return json({ message: "a class with this name already exists in this term" }, 400);
    }
    group.name = body.name;
  }
  if (body.homeroomTeacher !== undefined) {
    const teacher = await checkTeacher(body.homeroomTeacher);
    if (!teacher.ok) {
      return json({ message: "choose an approved teacher" }, 400);
    }
    group.homeroomTeacher = teacher.value;
  }
  await group.save();
  return json({ message: "class updated", class: await fullClass(group._id) });
}

/**---------------------------------------------------------------
 * @desc    add or remove students; a student added here leaves any
 *          other class of the same term
 * @route   /api/v1/classes/students/:id
 * @method  PUT
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function updateClassStudents({ request, params }) {
  const body = await readJson(request);
  const { error } = validateClassStudents(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  const group = await ClassGroupModel.findById(params.id);
  if (!group) {
    return json({ message: "class not found" }, 404);
  }

  if (body.remove) {
    await ClassGroupModel.updateOne({ _id: group._id }, { $pull: { students: { $in: body.remove } } });
    return json({ message: "students removed from the class", class: await fullClass(group._id) });
  }

  const ids = [...new Set(body.add)];
  if ((await StudentModel.countDocuments({ _id: { $in: ids } })) !== ids.length) {
    return json({ message: "some students were not found" }, 400);
  }
  // one class per term: take them out of the term's other classes first
  const moved = await ClassGroupModel.updateMany(
    { term: group.term, _id: { $ne: group._id }, students: { $in: ids } },
    { $pull: { students: { $in: ids } } }
  );
  await ClassGroupModel.updateOne({ _id: group._id }, { $addToSet: { students: { $each: ids } } });
  return json({
    message: "students added to the class",
    movedFrom: moved.modifiedCount,
    class: await fullClass(group._id),
  });
}

/**---------------------------------------------------------------
 * @desc    delete a class (its students stay, they just have no class)
 * @route   /api/v1/classes/:id
 * @method  DELETE
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function deleteClass({ params }) {
  const group = await ClassGroupModel.findByIdAndDelete(params.id);
  if (!group) {
    return json({ message: "class not found" }, 404);
  }
  await TimetableSlotModel.deleteMany({ classGroup: group._id });
  return json({ message: "class deleted", classId: group._id });
}
