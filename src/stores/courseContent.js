import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getFirestoreApi } from '../firebase/firestore'

const collectionPath = (courseId, name) => ['courses', courseId, ...name.split('/')]
const normalize = (snapshot) => ({ id: snapshot.id, ...snapshot.data() })
const byOrder = (a, b) =>
  (Number(a.order) || 0) - (Number(b.order) || 0)
  || String(a.title || '').localeCompare(String(b.title || ''))
const sortTree = (items) => [...items].sort(byOrder)
const upsertById = (items, item) => {
  const index = items.findIndex(entry => entry.id === item.id)
  if (index === -1) return [...items, item]
  const next = [...items]
  next[index] = item
  return next
}

export const useCourseContentStore = defineStore('courseContent', () => {
  const lessons = ref([])
  const chapters = ref([])
  const quizzes = ref([])
  const assignments = ref([])
  const questions = ref({})
  const submissions = ref({})
  const responses = ref({})
  const progress = ref({})
  const activeCourseId = ref('')
  const loading = ref(false)
  const saving = ref(false)
  const error = ref('')
  const progressError = ref('')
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
      const loadProgress = async () => {
        if (!userId || canManage) return []
        const snapshot = await api.getDocs(
          api.collection(db, ...collectionPath(courseId, `progress/${userId}/items`)),
        )
        return snapshot.docs.map(normalize)
      }

      const [lessonItems, quizItems, assignmentItems, chapterItems, progressItems] =
        await Promise.all([
          loadCollection('lessons'),
          loadCollection('quizzes'),
          loadCollection('assignments'),
          loadStructure(),
          loadProgress(),
        ])

      const questionGroups = await Promise.all(quizItems.map(async (quiz) => {
        const questionSnapshot = await api.getDocs(
          api.collection(db, ...collectionPath(courseId, `quizzes/${quiz.id}/questions`)),
        )
        let answerKeys = {}
        if (canManage) {
          const keySnapshot = await api.getDocs(
            api.collection(db, ...collectionPath(courseId, `quizzes/${quiz.id}/answerKeys`)),
          )
          answerKeys = Object.fromEntries(
            keySnapshot.docs.map(key => [key.id, key.data().answer || '']),
          )
        }
        const questionItems = questionSnapshot.docs.map((questionDoc) => {
          const question = normalize(questionDoc)
          if (canManage) question.answer = answerKeys[question.id] || ''
          return question
        })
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
      progress.value = Object.fromEntries(progressItems.map(item => [item.id, item]))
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

  const saveLesson = async (courseId, id, lesson) => {
    const fields = {
      title: String(lesson.title || '').trim().slice(0, 120),
      type: lesson.type || 'text',
      duration: String(lesson.duration || '').trim().slice(0, 40),
      content: String(lesson.content || '').trim().slice(0, 10000),
    }
    const savedId = await saveDocument(collectionPath(courseId, 'lessons'), id, fields, !id)
    const existing = lessons.value.find(item => item.id === savedId)
    lessons.value = upsertById(lessons.value, { ...existing, ...fields, id: savedId })
    return savedId
  }

  const removeLesson = async (courseId, id) => {
    await deleteDocument(collectionPath(courseId, 'lessons'), id)
    lessons.value = lessons.value.filter(item => item.id !== id)
  }

  const saveChapter = async (courseId, id, chapter) => {
    const fields = {
      title: String(chapter.title || '').trim().slice(0, 120),
      description: String(chapter.description || '').trim().slice(0, 2000),
      order: Math.min(9999, Math.max(0, Number(chapter.order) || 0)),
    }
    const savedId = await saveDocument(collectionPath(courseId, 'chapters'), id, fields, !id)
    const existing = chapters.value.find(item => item.id === savedId)
    chapters.value = sortTree(upsertById(chapters.value, {
      ...existing, ...fields, id: savedId, sections: existing?.sections || [],
    }))
    return savedId
  }

  const saveSection = async (courseId, chapterId, id, section) => {
    const fields = {
      title: String(section.title || '').trim().slice(0, 120),
      description: String(section.description || '').trim().slice(0, 2000),
      order: Math.min(9999, Math.max(0, Number(section.order) || 0)),
    }
    const savedId = await saveDocument(
      collectionPath(courseId, `chapters/${chapterId}/sections`), id, fields, !id,
    )
    chapters.value = chapters.value.map(chapter => {
      if (chapter.id !== chapterId) return chapter
      const existing = chapter.sections.find(item => item.id === savedId)
      return {
        ...chapter,
        sections: sortTree(upsertById(chapter.sections, {
          ...existing, ...fields, id: savedId, materials: existing?.materials || [],
        })),
      }
    })
    return savedId
  }

  const saveMaterial = async (courseId, chapterId, sectionId, id, material) => {
    const fields = {
      title: String(material.title || '').trim().slice(0, 120),
      type: ['text', 'video', 'audio', 'pdf', 'link'].includes(material.type)
        ? material.type
        : 'text',
      duration: String(material.duration || '').trim().slice(0, 40),
      content: String(material.content || '').trim().slice(0, 20000),
      url: String(material.url || '').trim().slice(0, 2048),
      order: Math.min(9999, Math.max(0, Number(material.order) || 0)),
    }
    const savedId = await saveDocument(
      collectionPath(courseId, `chapters/${chapterId}/sections/${sectionId}/materials`),
      id,
      fields,
      !id,
    )
    chapters.value = chapters.value.map(chapter => {
      if (chapter.id !== chapterId) return chapter
      return {
        ...chapter,
        sections: chapter.sections.map(section => {
          if (section.id !== sectionId) return section
          const existing = section.materials.find(item => item.id === savedId)
          return {
            ...section,
            materials: sortTree(upsertById(section.materials, {
              ...existing, ...fields, id: savedId,
            })),
          }
        }),
      }
    })
    return savedId
  }

  const saveProgress = async (courseId, userId, itemId, user, payload) => {
    if (!courseId || !userId || !itemId) return
    progressError.value = ''
    const { api, db } = await getFirestoreApi()
    const ref = api.doc(db, ...collectionPath(courseId, `progress/${userId}/items`), itemId)
    const existing = progress.value[itemId]
    const timestamp = api.serverTimestamp()
    const seconds = Math.max(0, Math.round(Number(payload.seconds) || 0))
    const required = Math.max(0, Math.round(Number(payload.requiredSeconds) || 0))
    const finished = Boolean(payload.completed) || (required > 0 && seconds >= required)

    try {
      if (!existing) {
        const data = {
          studentId: userId,
          studentName: String(user?.name || 'Student').slice(0, 80),
          status: finished ? 'completed' : 'in-progress',
          secondsSpent: seconds,
          requiredSeconds: required,
          firstOpenedAt: timestamp,
          lastSeenAt: timestamp,
          completedAt: finished ? timestamp : null,
          updatedAt: timestamp,
        }
        await api.setDoc(ref, data)
        progress.value = { ...progress.value, [itemId]: { id: itemId, ...data } }
        return
      }

      const hasCompletedAt = Boolean(existing.completedAt)
      const wasComplete = hasCompletedAt || existing.status === 'completed'
      const completed = wasComplete || finished
      const data = {
        secondsSpent: Math.max(Number(existing.secondsSpent) || 0, seconds),
        requiredSeconds: required,
        status: completed ? 'completed' : 'in-progress',
        lastSeenAt: timestamp,
        updatedAt: timestamp,
      }
      if (completed && !hasCompletedAt) data.completedAt = timestamp
      await api.updateDoc(ref, data)
      progress.value = { ...progress.value, [itemId]: { ...existing, ...data, id: itemId } }
    } catch (e) {
      progressError.value = e?.message || 'Unable to save lesson progress.'
      throw e
    }
  }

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
      chapters.value = chapters.value.filter(chapter => chapter.id !== chapterId)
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
      chapters.value = chapters.value.map(chapter => chapter.id === chapterId
        ? { ...chapter, sections: chapter.sections.filter(section => section.id !== sectionId) }
        : chapter)
    } catch (e) {
      error.value = e?.message || 'Unable to delete the section.'
      throw e
    } finally {
      saving.value = false
    }
  }

  const removeMaterial = async (courseId, chapterId, sectionId, id) => {
    await deleteDocument(
      collectionPath(courseId, `chapters/${chapterId}/sections/${sectionId}/materials`),
      id,
    )
    chapters.value = chapters.value.map(chapter => {
      if (chapter.id !== chapterId) return chapter
      return {
        ...chapter,
        sections: chapter.sections.map(section => section.id === sectionId
          ? { ...section, materials: section.materials.filter(material => material.id !== id) }
          : section),
      }
    })
  }

  const saveQuiz = async (courseId, id, quiz) => {
    const fields = {
      title: String(quiz.title || '').trim().slice(0, 120),
      type: quiz.type === 'exam' ? 'exam' : 'quiz',
      timeLimit: Math.min(600, Math.max(1, Number(quiz.timeLimit) || 10)),
    }
    const savedId = await saveDocument(collectionPath(courseId, 'quizzes'), id, fields, !id)
    const existing = quizzes.value.find(item => item.id === savedId)
    quizzes.value = upsertById(quizzes.value, { ...existing, ...fields, id: savedId })
    return savedId
  }

  const saveQuestion = async (courseId, quizId, question) => {
    const path = collectionPath(courseId, `quizzes/${quizId}/questions`)
    const fields = {
      prompt: String(question.prompt || '').trim().slice(0, 1000),
      type: question.type || 'short-answer',
      optionA: String(question.optionA || '').trim().slice(0, 250),
      optionB: String(question.optionB || '').trim().slice(0, 250),
      optionC: String(question.optionC || '').trim().slice(0, 250),
      optionD: String(question.optionD || '').trim().slice(0, 250),
    }
    const questionId = await saveDocument(path, question.id, fields, !question.id)
    const existing = (questions.value[quizId] || []).find(item => item.id === questionId)
    questions.value = {
      ...questions.value,
      [quizId]: upsertById(questions.value[quizId] || [], {
        ...existing,
        ...fields,
        id: questionId,
        answer: String(question.answer || existing?.answer || ''),
      }),
    }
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

  const saveAssignment = async (courseId, id, assignment) => {
    const fields = {
      title: String(assignment.title || '').trim().slice(0, 120),
      description: String(assignment.description || '').trim().slice(0, 5000),
      dueAt: new Date(`${assignment.due}T23:59:59`),
    }
    const savedId = await saveDocument(collectionPath(courseId, 'assignments'), id, fields, !id)
    const existing = assignments.value.find(item => item.id === savedId)
    assignments.value = upsertById(assignments.value, { ...existing, ...fields, id: savedId })
    return savedId
  }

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
    lessons, chapters, quizzes, assignments, questions, submissions, responses, progress,
    activeCourseId, gradeItems, structureStats,
    loading, saving, error, progressError, gradeRows, fetchCourseContent,
    saveLesson, removeLesson,
    saveChapter, removeChapter, saveSection, removeSection, saveMaterial, removeMaterial,
    saveProgress,
    saveQuiz, saveQuestion, submitQuiz,
    saveAssignment, submitAssignment, gradeSubmission, gradeResponse,
  }
})
