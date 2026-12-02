import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getFirestoreApi } from '../firebase/firestore'

const collectionPath = (courseId, name) => ['courses', courseId, ...name.split('/')]
const normalize = (snapshot) => ({ id: snapshot.id, ...snapshot.data() })
const byOrder = (a, b) =>
  (Number(a.order) || 0) - (Number(b.order) || 0)
  || String(a.title || '').localeCompare(String(b.title || ''))
const sortTree = (items) => [...items].sort(byOrder)

export const useCourseContentStore = defineStore('courseContent', () => {
  const lessons = ref([])
  const chapters = ref([])
  const quizzes = ref([])
  const assignments = ref([])
  const questions = ref({})
  const submissions = ref({})
  const responses = ref({})
  const activeCourseId = ref('')
  const loading = ref(false)
  const saving = ref(false)
  const error = ref('')
  let loadToken = 0

  const gradeItems = computed(() => [
    ...assignments.value.map(assignment => ({
      id: `assignment:${assignment.id}`,
      title: assignment.title,
    })),
    ...quizzes.value.flatMap((quiz) =>
      (questions.value[quiz.id] || []).map((question, index) => ({
        id: `quiz:${quiz.id}:${question.id}`,
        title: `${quiz.title} · Q${index + 1}`,
      })),
    ),
  ])

  const gradeRows = computed(() => {
    const rows = new Map()
    const addGrade = (studentId, student, itemId, grade) => {
      const row = rows.get(studentId) || {
        studentId,
        student: student || 'Student',
        items: [],
      }
      row.items.push({ itemId, grade: Number(grade) })
      rows.set(studentId, row)
    }

    Object.entries(submissions.value).forEach(([assignmentId, items]) => {
      items.forEach((submission) => {
        if (submission.grade == null) return
        addGrade(
          submission.studentId,
          submission.studentName,
          `assignment:${assignmentId}`,
          submission.grade,
        )
      })
    })
    Object.entries(responses.value).forEach(([responseKey, items]) => {
      const [quizId, questionId] = responseKey.split(':')
      items.forEach((response) => {
        if (response.grade == null) return
        addGrade(
          response.studentId,
          response.studentName,
          `quiz:${quizId}:${questionId}`,
          response.grade,
        )
      })
    })
    return [...rows.values()].map((row) => ({
      ...row,
      avg: row.items.reduce((sum, item) => sum + item.grade, 0) / row.items.length,
    }))
  })

  const structureStats = computed(() => {
    const sections = chapters.value.reduce((sum, chapter) => sum + chapter.sections.length, 0)
    const materials = chapters.value.reduce(
      (sum, chapter) => sum + chapter.sections.reduce(
        (sectionSum, section) => sectionSum + section.materials.length, 0,
      ),
      0,
    )
    return {
      chapters: chapters.value.length,
      sections,
      materials,
      legacy: lessons.value.length,
    }
  })

  const fetchCourseContent = async (courseId, userId, canManage) => {
    const token = ++loadToken
    activeCourseId.value = courseId
    loading.value = true
    error.value = ''
    try {
      const { api, db } = await getFirestoreApi()
      const loadCollection = async (name) => {
        const snapshot = await api.getDocs(api.collection(db, ...collectionPath(courseId, name)))
        return snapshot.docs.map(normalize)
      }
      const loadStructure = async () => {
        const chapterItems = await loadCollection('chapters')
        const tree = await Promise.all(chapterItems.map(async (chapter) => {
          const sectionItems = await loadCollection(`chapters/${chapter.id}/sections`)
          const sections = await Promise.all(sectionItems.map(async (section) => {
            const materialItems = await loadCollection(
              `chapters/${chapter.id}/sections/${section.id}/materials`,
            )
            return { ...section, materials: sortTree(materialItems) }
          }))
          return { ...chapter, sections: sortTree(sections) }
        }))
        return sortTree(tree)
      }

      const [lessonItems, quizItems, assignmentItems, chapterItems] = await Promise.all([
        loadCollection('lessons'),
        loadCollection('quizzes'),
        loadCollection('assignments'),
        loadStructure(),
      ])

      const questionGroups = await Promise.all(quizItems.map(async (quiz) => {
        const questionSnapshot = await api.getDocs(
          api.collection(db, ...collectionPath(courseId, `quizzes/${quiz.id}/questions`)),
        )
        const questionItems = await Promise.all(questionSnapshot.docs.map(async (questionDoc) => {
          const question = normalize(questionDoc)
          if (canManage) {
            const key = await api.getDoc(api.doc(
              db, ...collectionPath(courseId, `quizzes/${quiz.id}/answerKeys/${question.id}`),
            ))
            question.answer = key.exists() ? key.data().answer : ''
          }
          return question
        }))
        return [quiz.id, questionItems]
      }))
      const questionData = Object.fromEntries(questionGroups)

      const submissionGroups = await Promise.all(assignmentItems.map(async (assignment) => {
        const submissionPath = collectionPath(courseId, `assignments/${assignment.id}/submissions`)
        if (canManage) {
          const snapshot = await api.getDocs(api.collection(db, ...submissionPath))
          return [assignment.id, snapshot.docs.map(normalize)]
        }
        const snapshot = await api.getDoc(api.doc(db, ...submissionPath, userId))
        return [assignment.id, snapshot.exists() ? [normalize(snapshot)] : []]
      }))
      const submissionData = Object.fromEntries(submissionGroups)

      const responseGroups = await Promise.all(quizItems.flatMap((quiz) =>
          (questionData[quiz.id] || []).map(async (question) => {
            const path = collectionPath(courseId, `quizzes/${quiz.id}/questions/${question.id}/responses`)
            if (!canManage) {
              const response = await api.getDoc(api.doc(db, ...path, userId))
              return [`${quiz.id}:${question.id}`, response.exists() ? [normalize(response)] : []]
            }
            const snapshot = await api.getDocs(api.collection(db, ...path))
            return [`${quiz.id}:${question.id}`, snapshot.docs.map(normalize)]
          }),
        ))
      if (token !== loadToken) return
      lessons.value = lessonItems
      chapters.value = chapterItems
      quizzes.value = quizItems
      assignments.value = assignmentItems
      questions.value = questionData
      submissions.value = submissionData
      responses.value = Object.fromEntries(responseGroups)
    } catch (e) {
      if (token !== loadToken) return
      error.value = e?.message || 'Unable to load course content.'
      throw e
    } finally {
      if (token === loadToken) loading.value = false
    }
  }

  const saveDocument = async (path, id, fields, create) => {
    saving.value = true
    error.value = ''
    try {
      const { api, db } = await getFirestoreApi()
      const ref = id
        ? api.doc(db, ...path, id)
        : api.doc(api.collection(db, ...path))
      const timestamp = api.serverTimestamp()
      if (create) fields.createdAt = timestamp
      fields.updatedAt = timestamp
      if (id) await api.updateDoc(ref, fields)
      else await api.setDoc(ref, fields)
      return ref.id
    } catch (e) {
      error.value = e?.message || 'Unable to save course content.'
      throw e
    } finally {
      saving.value = false
    }
  }

  const deleteDocument = async (path, id) => {
    saving.value = true
    error.value = ''
    try {
      const { api, db } = await getFirestoreApi()
      await api.deleteDoc(api.doc(db, ...path, id))
    } catch (e) {
      error.value = e?.message || 'Unable to delete course content.'
      throw e
    } finally {
      saving.value = false
    }
  }

  const commitDeletes = async (api, db, refs) => {
    for (let index = 0; index < refs.length; index += 400) {
      const batch = api.writeBatch(db)
      refs.slice(index, index + 400).forEach(ref => batch.delete(ref))
      await batch.commit()
    }
  }

  const saveLesson = (courseId, id, lesson) => saveDocument(
    collectionPath(courseId, 'lessons'),
    id,
    {
      title: String(lesson.title || '').trim().slice(0, 120),
      type: lesson.type || 'text',
      duration: String(lesson.duration || '').trim().slice(0, 40),
      content: String(lesson.content || '').trim().slice(0, 10000),
    },
    !id,
  )

  const removeLesson = (courseId, id) =>
    deleteDocument(collectionPath(courseId, 'lessons'), id)

  const saveChapter = (courseId, id, chapter) => saveDocument(
    collectionPath(courseId, 'chapters'),
    id,
    {
      title: String(chapter.title || '').trim().slice(0, 120),
      description: String(chapter.description || '').trim().slice(0, 2000),
      order: Math.min(9999, Math.max(0, Number(chapter.order) || 0)),
    },
    !id,
  )

  const saveSection = (courseId, chapterId, id, section) => saveDocument(
    collectionPath(courseId, `chapters/${chapterId}/sections`),
    id,
    {
      title: String(section.title || '').trim().slice(0, 120),
      description: String(section.description || '').trim().slice(0, 2000),
      order: Math.min(9999, Math.max(0, Number(section.order) || 0)),
    },
    !id,
  )

  const saveMaterial = (courseId, chapterId, sectionId, id, material) => saveDocument(
    collectionPath(courseId, `chapters/${chapterId}/sections/${sectionId}/materials`),
    id,
    {
      title: String(material.title || '').trim().slice(0, 120),
      type: ['text', 'video', 'audio', 'pdf', 'link'].includes(material.type)
        ? material.type
        : 'text',
      duration: String(material.duration || '').trim().slice(0, 40),
      content: String(material.content || '').trim().slice(0, 20000),
      url: String(material.url || '').trim().slice(0, 2048),
      order: Math.min(9999, Math.max(0, Number(material.order) || 0)),
    },
    !id,
  )

  const removeChapter = async (courseId, chapterId) => {
    saving.value = true
    error.value = ''
    try {
      const { api, db } = await getFirestoreApi()
      const refs = []
      const sections = await api.getDocs(
        api.collection(db, ...collectionPath(courseId, `chapters/${chapterId}/sections`)),
      )
      for (const section of sections.docs) {
        const materials = await api.getDocs(api.collection(
          db,
          ...collectionPath(courseId, `chapters/${chapterId}/sections/${section.id}/materials`),
        ))
        refs.push(...materials.docs.map(document => document.ref), section.ref)
      }
      refs.push(api.doc(db, ...collectionPath(courseId, 'chapters'), chapterId))
      await commitDeletes(api, db, refs)
    } catch (e) {
      error.value = e?.message || 'Unable to delete the chapter.'
      throw e
    } finally {
      saving.value = false
    }
  }

  const removeSection = async (courseId, chapterId, sectionId) => {
    saving.value = true
    error.value = ''
    try {
      const { api, db } = await getFirestoreApi()
      const materials = await api.getDocs(api.collection(
        db,
        ...collectionPath(courseId, `chapters/${chapterId}/sections/${sectionId}/materials`),
      ))
      const refs = [
        ...materials.docs.map(document => document.ref),
        api.doc(db, ...collectionPath(
          courseId, `chapters/${chapterId}/sections`,
        ), sectionId),
      ]
      await commitDeletes(api, db, refs)
    } catch (e) {
      error.value = e?.message || 'Unable to delete the section.'
      throw e
    } finally {
      saving.value = false
    }
  }

  const removeMaterial = (courseId, chapterId, sectionId, id) =>
    deleteDocument(
      collectionPath(courseId, `chapters/${chapterId}/sections/${sectionId}/materials`),
      id,
    )

  const saveQuiz = (courseId, id, quiz) => saveDocument(
    collectionPath(courseId, 'quizzes'),
    id,
    {
      title: String(quiz.title || '').trim().slice(0, 120),
      type: quiz.type === 'exam' ? 'exam' : 'quiz',
      timeLimit: Math.min(600, Math.max(1, Number(quiz.timeLimit) || 10)),
    },
    !id,
  )

  const saveQuestion = async (courseId, quizId, question) => {
    const path = collectionPath(courseId, `quizzes/${quizId}/questions`)
    const questionId = await saveDocument(path, question.id, {
      prompt: String(question.prompt || '').trim().slice(0, 1000),
      type: question.type || 'short-answer',
      optionA: String(question.optionA || '').trim().slice(0, 250),
      optionB: String(question.optionB || '').trim().slice(0, 250),
      optionC: String(question.optionC || '').trim().slice(0, 250),
      optionD: String(question.optionD || '').trim().slice(0, 250),
    }, !question.id)
    if (question.answer) {
      const { api, db } = await getFirestoreApi()
      await api.setDoc(
        api.doc(db, ...collectionPath(courseId, `quizzes/${quizId}/answerKeys/${questionId}`)),
        { answer: String(question.answer).slice(0, 500) },
        { merge: true },
      )
    }
  }

  const submitQuiz = async (courseId, quizId, user, answers) => {
    saving.value = true
    error.value = ''
    try {
      const { api, db } = await getFirestoreApi()
      const batch = api.writeBatch(db)
      Object.entries(answers).forEach(([questionId, answer]) => {
        batch.set(api.doc(
          db,
          ...collectionPath(courseId, `quizzes/${quizId}/questions/${questionId}/responses`),
          user.id,
        ), {
          studentId: user.id,
          studentName: String(user.name || 'Student').slice(0, 80),
          answer: String(answer || '').trim().slice(0, 1000),
          status: 'submitted',
          grade: null,
          feedback: '',
          submittedAt: api.serverTimestamp(),
          updatedAt: api.serverTimestamp(),
        })
      })
      await batch.commit()
      Object.entries(answers).forEach(([questionId, answer]) => {
        responses.value[`${quizId}:${questionId}`] = [{
          id: user.id,
          studentId: user.id,
          studentName: String(user.name || 'Student').slice(0, 80),
          answer: String(answer || '').trim().slice(0, 1000),
          status: 'submitted',
          grade: null,
          feedback: '',
        }]
      })
    } catch (e) {
      error.value = e?.message || 'Unable to submit quiz answers.'
      throw e
    } finally {
      saving.value = false
    }
  }

  const saveAssignment = (courseId, id, assignment) => saveDocument(
    collectionPath(courseId, 'assignments'),
    id,
    {
      title: String(assignment.title || '').trim().slice(0, 120),
      description: String(assignment.description || '').trim().slice(0, 5000),
      dueAt: new Date(`${assignment.due}T23:59:59`),
    },
    !id,
  )

  const submitAssignment = async (courseId, assignmentId, user, note) => {
    saving.value = true
    error.value = ''
    try {
      const { api, db } = await getFirestoreApi()
      const ref = api.doc(db, ...collectionPath(
        courseId, `assignments/${assignmentId}/submissions`,
      ), user.id)
      const existing = submissions.value[assignmentId]?.[0]
      if (existing) {
        await api.updateDoc(ref, {
          note: String(note || '').trim().slice(0, 5000),
          updatedAt: api.serverTimestamp(),
        })
      } else {
        await api.setDoc(ref, {
          studentId: user.id,
          studentName: String(user.name || 'Student').slice(0, 80),
          note: String(note || '').trim().slice(0, 5000),
          status: 'submitted',
          grade: null,
          feedback: '',
          submittedAt: api.serverTimestamp(),
          updatedAt: api.serverTimestamp(),
        })
      }
      const snapshot = await api.getDoc(ref)
      submissions.value[assignmentId] = [normalize(snapshot)]
    } catch (e) {
      error.value = e?.message || 'Unable to submit assignment.'
      throw e
    } finally {
      saving.value = false
    }
  }

  const gradeSubmission = async (courseId, assignmentId, submission, grade, feedback) => {
    saving.value = true
    error.value = ''
    try {
      const { api, db } = await getFirestoreApi()
      await api.updateDoc(api.doc(
        db, ...collectionPath(courseId, `assignments/${assignmentId}/submissions`),
        submission.studentId,
      ), {
        grade: Math.min(100, Math.max(0, Number(grade) || 0)),
        feedback: String(feedback || '').trim().slice(0, 1000),
        status: 'graded',
        updatedAt: api.serverTimestamp(),
      })
      submission.grade = Math.min(100, Math.max(0, Number(grade) || 0))
      submission.feedback = String(feedback || '').trim().slice(0, 1000)
      submission.status = 'graded'
    } catch (e) {
      error.value = e?.message || 'Unable to save the grade.'
      throw e
    } finally {
      saving.value = false
    }
  }

  const gradeResponse = async (courseId, quizId, questionId, response, grade, feedback) => {
    saving.value = true
    error.value = ''
    try {
      const { api, db } = await getFirestoreApi()
      await api.updateDoc(api.doc(
        db, ...collectionPath(
          courseId, `quizzes/${quizId}/questions/${questionId}/responses`,
        ), response.studentId,
      ), {
        grade: Math.min(100, Math.max(0, Number(grade) || 0)),
        feedback: String(feedback || '').trim().slice(0, 1000),
        status: 'graded',
        updatedAt: api.serverTimestamp(),
      })
      response.grade = Math.min(100, Math.max(0, Number(grade) || 0))
      response.feedback = String(feedback || '').trim().slice(0, 1000)
      response.status = 'graded'
    } catch (e) {
      error.value = e?.message || 'Unable to save the quiz grade.'
      throw e
    } finally {
      saving.value = false
    }
  }

  return {
    lessons, chapters, quizzes, assignments, questions, submissions, responses,
    activeCourseId, gradeItems, structureStats,
    loading, saving, error, gradeRows, fetchCourseContent,
    saveLesson, removeLesson,
    saveChapter, removeChapter, saveSection, removeSection, saveMaterial, removeMaterial,
    saveQuiz, saveQuestion, submitQuiz,
    saveAssignment, submitAssignment, gradeSubmission, gradeResponse,
  }
})
