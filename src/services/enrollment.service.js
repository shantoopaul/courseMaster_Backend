const Enrollment = require("../models/Enrollment");
const Course = require("../models/Course");

const enrollCourse = async (studentId, courseId, batchId = null) => {
  const course = await Course.findById(courseId);
  if (!course) throw new Error("Course not found");

  const existing = await Enrollment.findOne({
    student: studentId,
    course: courseId,
  });

  // BUG-002 fix: correct inverted logic
  if (existing) throw new Error("Already enrolled in this course");

  return Enrollment.create({
    student: studentId,
    course: courseId,
    batchId,
    progress: { completedLessons: [], percent: 0 },
  });
};

const getMyEnrollments = async (studentId) => {
  return Enrollment.find({ student: studentId })
    .populate("course", "title instructorName price category tags")
    .sort({ createdAt: -1 });
};

const completeLesson = async (enrollId, lessonId, studentId) => {
  const enrollment = await Enrollment.findById(enrollId);
  if (!enrollment) throw new Error("Enrollment not found");

  // BUG-010 fix: ownership check (IDOR)
  if (String(enrollment.student) !== String(studentId)) {
    const err = new Error("Not authorized to update this enrollment");
    err.statusCode = 403;
    throw err;
  }

  const course = await Course.findById(enrollment.course);
  if (!course) throw new Error("Course not found");

  // BUG-011 fix: only allow lessons that actually exist in the syllabus
  let lessonExists = false;
  for (const mod of course.syllabus) {
    for (const lesson of mod.lessons || []) {
      if (String(lesson._id) === String(lessonId)) {
        lessonExists = true;
        break;
      }
    }
    if (lessonExists) break;
  }
  if (!lessonExists) throw new Error("Lesson not found in this course");

  const alreadyDone = enrollment.progress.completedLessons
    .map(String)
    .includes(String(lessonId));

  if (!alreadyDone) enrollment.progress.completedLessons.push(lessonId);

  const totalLessons = course.syllabus.reduce(
    (sum, mod) => sum + mod.lessons.length,
    0
  );
  const completed = enrollment.progress.completedLessons.length;
  enrollment.progress.percent =
    totalLessons === 0 ? 0 : Math.round((completed / totalLessons) * 100);

  // BUG-006 fix: await the save
  await enrollment.save();
  return enrollment;
};

module.exports = { enrollCourse, getMyEnrollments, completeLesson };