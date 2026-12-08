// getAssignments — BUG-005 fix
const getAssignments = async (query = {}) => {
  const filter = {};
  if (query.courseId) filter.course = query.courseId; // was filter.courseId

  const submissions = await AssignmentSubmission.find(filter)
    .populate("student", "name email")
    .populate("course", "title syllabus")
    .populate("reviewer", "name")
    .sort({ createdAt: -1 });

  return submissions.map((sub) => {
    const obj = sub.toObject();
    let lessonTitle = "Unknown Lesson";
    if (sub.course && sub.course.syllabus) {
      for (const mod of sub.course.syllabus) {
        for (const lesson of mod.lessons || []) {
          if (String(lesson._id) === String(sub.lessonId)) {
            lessonTitle = lesson.title;
            obj.assignmentPrompt = lesson.assignmentPrompt || "";
            break;
          }
        }
        if (lessonTitle !== "Unknown Lesson") break;
      }
    }
    obj.lessonTitle = lessonTitle;
    return obj;
  });
};

// reviewAssignment — BUG-016 fix
const reviewAssignment = async (id, payload, adminId) => {
  const { reviewNotes, grade, status } = payload;

  if (typeof grade !== "undefined" && grade !== null) {
    if (typeof grade !== "number" || Number.isNaN(grade) || grade < 0 || grade > 100) {
      throw new Error("Grade must be a number between 0 and 100");
    }
  }

  const update = {};
  if (typeof status !== "undefined") update.status = status;
  if (typeof reviewNotes !== "undefined") update.reviewNotes = reviewNotes;
  if (typeof grade !== "undefined") update.grade = grade;
  if (adminId) update.reviewer = adminId;

  const submission = await AssignmentSubmission.findByIdAndUpdate(id, update, {
    new: true,
  })
    .populate("student", "name email")
    .populate("course", "title")
    .populate("reviewer", "name");

  if (!submission) throw new Error("Submission not found");
  return submission;
};