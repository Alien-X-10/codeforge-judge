import { useParams, Link } from 'react-router-dom'
import { useState, useEffect, useRef } from 'react'
import api from '../services/api'
import Editor from '@monaco-editor/react'
import './Problem.css'

const starterCode = {
  'c++': `#include <bits/stdc++.h>
using namespace std;

int main() {

    return 0;
}`,

  java: `import java.util.*;

public class Main {
    public static void main(String[] args) {

    }
}`,

  javascript: `const fs = require("fs");

const input = fs.readFileSync(0, "utf8");

console.log(input);`
}

const languageLabels = {
  'c++': 'C++',
  java: 'Java',
  javascript: 'JavaScript'
}

const normalizeLanguageKey = (lang) => {
  const lower = String(lang || '').trim().toLowerCase()
  if (lower === 'cpp' || lower === 'c++') return 'c++'
  if (lower === 'js' || lower === 'javascript') return 'javascript'
  if (lower === 'java') return 'java'
  return lower
}

const getProblemStarterCodes = (problemData) => {
  const initial = {
    'c++': starterCode['c++'],
    java: starterCode.java,
    javascript: starterCode.javascript
  }

  if (Array.isArray(problemData?.startCode)) {
    problemData.startCode.forEach((entry) => {
      const key = normalizeLanguageKey(entry?.language)
      if (
        key &&
        Object.prototype.hasOwnProperty.call(initial, key) &&
        typeof entry.initialCode === 'string' &&
        entry.initialCode.trim().length > 0
      ) {
        initial[key] = entry.initialCode
      }
    })
  }

  return initial
}

/* =========================================================
   STATUS + SUBMISSION HELPERS
========================================================= */

const normalizeSubmissionStatus = (status) => {
  if (!status) return 'unknown'

  const raw =
    typeof status === 'object'
      ? status.description || status.id || status.status
      : status

  const value = String(raw).toLowerCase().trim()

  if (['accepted', 'accepted.', '3'].includes(value)) return 'accepted'
  if (['wrong', 'wrong answer', 'wrong_answer', '4'].includes(value)) return 'wrong'
  if (['compile_error', 'compilation error', 'compilation_error', '6'].includes(value)) return 'compile_error'
  if (['runtime_error', 'runtime error', '7', '11', '12', '13', '14'].includes(value)) return 'runtime_error'
  if (['tle', 'time limit exceeded', 'time_limit_exceeded', '5'].includes(value)) return 'tle'
  if (['pending', 'queued', 'processing', 'in queue'].includes(value)) return 'pending'
  if (['error', 'internal error'].includes(value)) return 'error'

  return value
}

const formatSubmissionDate = (date) => {
  if (!date) return '-'

  const parsedDate = new Date(date)

  if (Number.isNaN(parsedDate.getTime())) return '-'

  return parsedDate.toLocaleString([], {
    dateStyle: 'medium',
    timeStyle: 'short'
  })
}

const getSubmissionPassedCount = (submission) => {
  if (
    submission?.testCasesPassed !== undefined &&
    submission?.testCasesPassed !== null
  ) {
    return Number(submission.testCasesPassed)
  }

  if (Array.isArray(submission?.testCases)) {
    return submission.testCases.filter(
      (test) =>
        test?.status?.id === 3 ||
        normalizeSubmissionStatus(test?.status) === 'accepted'
    ).length
  }

  return null
}

const getSubmissionTotalCount = (submission) => {
  if (
    submission?.testCasesTotal !== undefined &&
    submission?.testCasesTotal !== null
  ) {
    return Number(submission.testCasesTotal)
  }

  if (Array.isArray(submission?.testCases)) {
    return submission.testCases.length
  }

  return null
}

const getStatusLabel = (status) => {
  switch (normalizeSubmissionStatus(status)) {
    case 'accepted':
      return 'Accepted'
    case 'wrong':
      return 'Wrong Answer'
    case 'compile_error':
      return 'Compilation Error'
    case 'runtime_error':
      return 'Runtime Error'
    case 'tle':
      return 'Time Limit Exceeded'
    case 'pending':
      return 'Pending'
    case 'error':
      return 'Error'
    default:
      if (status && typeof status === 'object') {
        return status.description || status.name || 'Unknown'
      }
      return status || 'Unknown'
  }
}

const getStatusClassName = (status) => {
  switch (normalizeSubmissionStatus(status)) {
    case 'accepted':
      return 'text-success'

    case 'tle':
    case 'pending':
      return 'text-warning'

    case 'wrong':
    case 'compile_error':
    case 'runtime_error':
    case 'error':
      return 'text-error'

    default:
      return 'text-base-content'
  }
}

const getStatusIcon = (status) => {
  switch (normalizeSubmissionStatus(status)) {
    case 'accepted':
      return '✓'

    case 'tle':
    case 'pending':
      return '⚠'

    default:
      return '✗'
  }
}

/* =========================================================
   STATUS HELPER
========================================================= */

const getStatusInfo = (result, resultType) => {
  if (!result) {
    return {
      key: null,
      label: '',
      icon: '',
      className: ''
    }
  }

  if (
    result.status === 'error' ||
    (result.success === false && !result.result)
  ) {
    return {
      key: 'error',
      label: 'Error',
      icon: '✗',
      className: 'text-error'
    }
  }

  if (resultType === 'submit' && result.submission?.status) {
    switch (normalizeSubmissionStatus(result.submission.status)) {
      case 'accepted':
        return {
          key: 'accepted',
          label: 'Accepted',
          icon: '✓',
          className: 'text-success'
        }

      case 'wrong':
        return {
          key: 'wrong',
          label: 'Wrong Answer',
          icon: '✗',
          className: 'text-error'
        }

      case 'compile_error':
        return {
          key: 'compile_error',
          label: 'Compilation Error',
          icon: '✗',
          className: 'text-error'
        }

      case 'runtime_error':
        return {
          key: 'runtime_error',
          label: 'Runtime Error',
          icon: '✗',
          className: 'text-error'
        }

      case 'tle':
        return {
          key: 'tle',
          label: 'Time Limit Exceeded',
          icon: '⚠',
          className: 'text-warning'
        }

      case 'error':
        return {
          key: 'error',
          label: 'Error',
          icon: '✗',
          className: 'text-error'
        }

      default:
        return {
          key: 'wrong',
          label: 'Wrong Answer',
          icon: '✗',
          className: 'text-error'
        }
    }
  }

  if (resultType === 'custom') {
    switch (normalizeSubmissionStatus(result.status)) {
      case 'accepted':
        return {
          key: 'accepted',
          label: 'Accepted',
          icon: '✓',
          className: 'text-success'
        }

      case 'compile_error':
        return {
          key: 'compile_error',
          label: 'Compilation Error',
          icon: '✗',
          className: 'text-error'
        }

      case 'runtime_error':
        return {
          key: 'runtime_error',
          label: 'Runtime Error',
          icon: '✗',
          className: 'text-error'
        }

      case 'tle':
        return {
          key: 'tle',
          label: 'Time Limit Exceeded',
          icon: '⚠',
          className: 'text-warning'
        }

      case 'wrong':
        return {
          key: 'wrong',
          label: 'Wrong Answer',
          icon: '✗',
          className: 'text-error'
        }

      default:
        return {
          key: 'error',
          label: 'Error',
          icon: '✗',
          className: 'text-error'
        }
    }
  }

  if (
    resultType === 'run' &&
    Array.isArray(result.result)
  ) {
    const tests = result.result

    if (
      tests.length > 0 &&
      tests.every(
        (test) => test.status?.id === 3
      )
    ) {
      return {
        key: 'accepted',
        label: 'Accepted',
        icon: '✓',
        className: 'text-success'
      }
    }

    if (
      tests.some(
        (test) => test.status?.id === 6
      )
    ) {
      return {
        key: 'compile_error',
        label: 'Compilation Error',
        icon: '✗',
        className: 'text-error'
      }
    }

    if (
      tests.some(
        (test) => test.status?.id === 5
      )
    ) {
      return {
        key: 'tle',
        label: 'Time Limit Exceeded',
        icon: '⚠',
        className: 'text-warning'
      }
    }

    if (
      tests.some(
        (test) =>
          test.status?.id === 7 ||
          test.status?.id === 11
      )
    ) {
      return {
        key: 'runtime_error',
        label: 'Runtime Error',
        icon: '✗',
        className: 'text-error'
      }
    }

    return {
      key: 'wrong',
      label: 'Wrong Answer',
      icon: '✗',
      className: 'text-error'
    }
  }

  return {
    key: 'error',
    label: 'Error',
    icon: '✗',
    className: 'text-error'
  }
}

/* =========================================================
   MAIN COMPONENT
========================================================= */

function Problem() {
  const { id } = useParams()

  const [problem, setProblem] = useState(null)
  const [problemLoading, setProblemLoading] = useState(true)
  const [problemError, setProblemError] = useState(null)
  const [currentUser, setCurrentUser] = useState(null)

  const [language, setLanguage] = useState('c++')

  // Controls the custom language dropdown.
  const [languageOpen, setLanguageOpen] = useState(false)

  const [selectedTestCase, setSelectedTestCase] =
    useState(0)

  const [customInput, setCustomInput] =
    useState('')

  /* =====================================================
     CODE STATE
  ===================================================== */

  const [codes, setCodes] = useState({
    'c++': starterCode['c++'],
    java: starterCode.java,
    javascript: starterCode.javascript
  })

  const [codeSaved, setCodeSaved] = useState(true)

  const [restoredDraft, setRestoredDraft] =
    useState(false)

  /* =====================================================
     RESULT STATE
  ===================================================== */

  const [result, setResult] = useState(null)
  const [problemTab, setProblemTab] = useState('description')

  const [runLoading, setRunLoading] =
    useState(false)

  const [customLoading, setCustomLoading] =
    useState(false)

  const [submitLoading, setSubmitLoading] =
    useState(false)

  const [resultType, setResultType] =
    useState(null)

  const [resultOpen, setResultOpen] =
    useState(false)

  const [resultHeight, setResultHeight] = useState(null)

  const [isResizingResult, setIsResizingResult] = useState(false)

  const [selectedResultCase, setSelectedResultCase] = useState(0)

  const [leftSplitRatio, setLeftSplitRatio] = useState(0.46)

  const [isResizingSplit, setIsResizingSplit] = useState(false)

  /* =====================================================
     SOLVED STATE
  ===================================================== */

  const [solvedProblems, setSolvedProblems] =
    useState([])

  /* =====================================================
     EDITOR SETTINGS
  ===================================================== */

  const [isFullscreen, setIsFullscreen] =
    useState(false)

  const [showSettings, setShowSettings] =
    useState(false)

  const [fontSize, setFontSize] =
    useState(16)

  const [wordWrap, setWordWrap] =
    useState('off')

  const [editorMinimap, setEditorMinimap] =
    useState(false)

  /* =====================================================
     FAVORITE
  ===================================================== */

  const [isFavorite, setIsFavorite] =
    useState(false)

  const [favoriteLoading, setFavoriteLoading] =
    useState(false)

  /* =====================================================
     SUBMISSIONS
  ===================================================== */

  const [recentSubmissions, setRecentSubmissions] =
    useState([])

  const [submissionsLoading, setSubmissionsLoading] =
    useState(false)

  const [submissionPage, setSubmissionPage] =
    useState(1)

  const [submissionPageSize, setSubmissionPageSize] =
    useState(5)

  const [submissionStatusFilter, setSubmissionStatusFilter] =
    useState('all')

  const [submissionLanguageFilter, setSubmissionLanguageFilter] =
    useState('all')

  const [activeRightTab, setActiveRightTab] = useState('code')
  const [viewedSubmission, setViewedSubmission] = useState(null)
  const [viewedSubmissionLoading, setViewedSubmissionLoading] = useState(false)
  const [viewedSubmissionError, setViewedSubmissionError] = useState('')
  const [submissionCodeCopied, setSubmissionCodeCopied] = useState(false)

  /* =====================================================
     HINTS
  ===================================================== */

  const [showHints, setShowHints] =
    useState(false)

  const [openHint, setOpenHint] =
    useState(null)

  /* =====================================================
     DISCUSSION
  ===================================================== */

  const [discussions, setDiscussions] =
    useState([])

  const [discussionLoading, setDiscussionLoading] =
    useState(false)

  const [discussionPosting, setDiscussionPosting] =
    useState(false)

  const [discussionContent, setDiscussionContent] =
    useState('')

  const [discussionError, setDiscussionError] =
    useState('')

  const [expandedDiscussionId, setExpandedDiscussionId] =
    useState(null)

  const [commentsByDiscussion, setCommentsByDiscussion] =
    useState({})

  const [commentsLoadingId, setCommentsLoadingId] =
    useState(null)

  const [commentInputs, setCommentInputs] =
    useState({})

  const [commentPostingId, setCommentPostingId] =
    useState(null)

  const [commentErrorById, setCommentErrorById] =
    useState({})

  /* =====================================================
     SOLUTION
  ===================================================== */

  const [showSolution, setShowSolution] =
    useState(false)

  /* =====================================================
     REFS
  ===================================================== */

  const editorPanelRef = useRef(null)

  const editorRef = useRef(null)

  const saveTimerRef = useRef(null)

  const languageMenuRef = useRef(null)

  const activeSubmissionRequestRef = useRef(null)

  const workspaceGridRef = useRef(null)

  const codePaneRef = useRef(null)

  const resultDrawerRef = useRef(null)

  const dragCleanupsRef = useRef({ split: null, result: null })

  const shortcutHandlersRef = useRef({
    runCode: () => {},
    submitCode: () => {},
    saveCodeManually: () => {}
  })

  const code = codes[language]

  const problemStarterCodes =
    getProblemStarterCodes(problem)

  /* =========================================================
     LOCAL STORAGE KEYS
  ========================================================= */

  const getStorageKey = (
    problemId,
    selectedLanguage
  ) => {
    return `leetcode-draft-${problemId}-${selectedLanguage}`
  }

  /* =========================================================
     FETCH PROBLEM
  ========================================================= */

  useEffect(() => {
    let cancelled = false

    const fetchProblem = async () => {
      try {
        const response = await api.get(
          `/problem/problemById/${id}`
        )

        if (cancelled) return

        const loadedProblem = response.data
        const baseCodes =
          getProblemStarterCodes(loadedProblem)

        const loadedCodes = { ...baseCodes }
        Object.keys(loadedCodes).forEach(
          (lang) => {
            const savedCode =
              localStorage.getItem(
                getStorageKey(id, lang)
              )

            if (savedCode !== null) {
              loadedCodes[lang] = savedCode
            }
          }
        )

        setProblem(loadedProblem)
        setProblemError(null)
        setSelectedTestCase(0)
        setActiveRightTab('code')
        setResultHeight(null)
        setViewedSubmission(null)
        setViewedSubmissionError('')
        setViewedSubmissionLoading(false)
        setSubmissionCodeCopied(false)
        activeSubmissionRequestRef.current = null
        setCodes(loadedCodes)
        setCodeSaved(true)

        const currentSavedCode =
          localStorage.getItem(
            getStorageKey(id, 'c++')
          )

        setRestoredDraft(
          currentSavedCode !== null &&
          currentSavedCode !== baseCodes['c++']
        )

        const [
          solvedRes,
          favoriteRes,
          profileRes
        ] = await Promise.allSettled([
          api.get('/submission/solved-problems'),
          api.get('/problem/favorites'),
          api.get('/user/profile')
        ])

        if (cancelled) return

        if (solvedRes.status === 'fulfilled') {
          setSolvedProblems(
            solvedRes.value.data?.solvedProblems || []
          )
        }

        if (favoriteRes.status === 'fulfilled') {
          const favoriteProblems =
            favoriteRes.value.data?.favoriteProblems || []

          const favorite =
            favoriteProblems.some(
              (favoriteProblem) =>
                (favoriteProblem?._id || favoriteProblem?.id)?.toString() ===
                id?.toString()
            )

          setIsFavorite(favorite)
        } else {
          setIsFavorite(false)
        }

        if (profileRes.status === 'fulfilled') {
          const profileData = profileRes.value.data
          setCurrentUser(
            profileData?.user ||
            profileData?.data ||
            profileData ||
            null
          )
        }
      } catch (error) {
        console.error(
          'Failed to load problem:',
          error
        )

        if (!cancelled) {
          const status = error.response?.status
          setProblem(null)
          setProblemError({
            status,
            message:
              status === 401
                ? 'Please log in to view and solve this problem.'
                : error.response?.data?.message ||
                  'Failed to load problem.'
          })
        }
      } finally {
        if (!cancelled) {
          setProblemLoading(false)
        }
      }
    }

    fetchProblem()

    return () => {
      cancelled = true
    }
  }, [id])

  /* =========================================================
     FULLSCREEN LISTENER
  ========================================================= */

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(
        document.fullscreenElement ===
        editorPanelRef.current
      )
    }

    document.addEventListener(
      'fullscreenchange',
      handleFullscreenChange
    )

    return () => {
      document.removeEventListener(
        'fullscreenchange',
        handleFullscreenChange
      )
    }
  }, [])

  useEffect(() => {
    if (!languageOpen) return

    const handleClickOutside = (event) => {
      if (
        languageMenuRef.current &&
        !languageMenuRef.current.contains(event.target)
      ) {
        setLanguageOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [languageOpen])

  /* =========================================================
     KEYBOARD SHORTCUTS
  ========================================================= */

  useEffect(() => {
    const handleKeyboardShortcuts = (event) => {
      if (!event.ctrlKey) return

      if (
        event.key === 'Enter' &&
        !event.shiftKey
      ) {
        event.preventDefault()

        if (
          !runLoading &&
          !customLoading &&
          !submitLoading
        ) {
          shortcutHandlersRef.current.runCode()
        }
      }

      if (
        event.shiftKey &&
        event.key === 'Enter'
      ) {
        event.preventDefault()

        if (
          !runLoading &&
          !customLoading &&
          !submitLoading
        ) {
          shortcutHandlersRef.current.submitCode()
        }
      }

      if (
        event.key.toLowerCase() === 's'
      ) {
        event.preventDefault()

        shortcutHandlersRef.current.saveCodeManually()
      }
    }

    window.addEventListener(
      'keydown',
      handleKeyboardShortcuts
    )

    return () => {
      window.removeEventListener(
        'keydown',
        handleKeyboardShortcuts
      )
    }
  }, [
    runLoading,
    customLoading,
    submitLoading
  ])

  /* =========================================================
     AUTO SAVE
  ========================================================= */

  useEffect(() => {
    if (!problem || !id) return

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current)
    }

    saveTimerRef.current =
      setTimeout(() => {
        try {
          localStorage.setItem(
            getStorageKey(id, language),
            code
          )

          setCodeSaved(true)
        } catch (error) {
          console.error(
            'Could not save code:',
            error
          )
        }
      }, 700)

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(
          saveTimerRef.current
        )
      }
    }
  }, [
    code,
    language,
    id,
    problem
  ])

  /* =========================================================
     SOLVED
  ========================================================= */

  const isSolved =
    solvedProblems.some(
      (solvedProblem) =>
        solvedProblem._id === id
    )

  /* =========================================================
     CLEAR RESULT
  ========================================================= */

  const clearResult = () => {
    setResult(null)
    setResultType(null)
    setResultOpen(false)
    setSelectedResultCase(0)
  }

  /* =========================================================
     PANEL RESIZERS (HORIZONTAL SPLIT + RESULT DRAWER)
  ========================================================= */

  useEffect(() => {
    const cleanups = dragCleanupsRef.current
    return () => {
      cleanups.result?.()
      cleanups.split?.()
    }
  }, [])

  const startPointerDrag = ({ e, cursor, cleanupKey, setActive, onMove }) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    e.preventDefault()

    dragCleanupsRef.current[cleanupKey]?.()
    setActive(true)
    document.body.style.cursor = cursor

    const onPointerMove = (moveEvent) => onMove(moveEvent)

    const stopDrag = () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', stopDrag)
      window.removeEventListener('pointercancel', stopDrag)
      document.body.style.cursor = ''
      setActive(false)
      dragCleanupsRef.current[cleanupKey] = null
    }

    dragCleanupsRef.current[cleanupKey] = stopDrag
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', stopDrag)
    window.addEventListener('pointercancel', stopDrag)
  }

  const clampLeftSplitRatio = (ratio) =>
    Math.min(0.75, Math.max(0.25, Math.round(ratio * 1000) / 1000))

  const handleSplitResizeStart = (e) => {
    const gridEl = workspaceGridRef.current
    if (!gridEl) return

    const rect = gridEl.getBoundingClientRect()
    const resizerWidth = 16
    const usableWidth = rect.width - resizerWidth
    if (usableWidth <= 0) return

    startPointerDrag({
      e,
      cursor: 'col-resize',
      cleanupKey: 'split',
      setActive: setIsResizingSplit,
      onMove: (moveEvent) => {
        const leftPx = moveEvent.clientX - rect.left - resizerWidth / 2
        setLeftSplitRatio(clampLeftSplitRatio(leftPx / usableWidth))
      }
    })
  }

  const handleSplitResizeDoubleClick = () => {
    setLeftSplitRatio(0.46)
  }

  const handleSplitResizeKeyDown = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const delta = e.key === 'ArrowRight' ? 0.03 : -0.03
    setLeftSplitRatio((prev) => clampLeftSplitRatio(prev + delta))
  }

  const clampResultHeight = (nextHeight) => {
    const paneHeight =
      codePaneRef.current?.getBoundingClientRect().height || 620
    const maxHeight = Math.max(220, Math.round(paneHeight - 105))
    return Math.round(Math.min(maxHeight, Math.max(120, nextHeight)))
  }

  const handleResultResizeStart = (e) => {
    if (!resultOpen) return

    const startY = e.clientY
    const startHeight =
      resultDrawerRef.current?.getBoundingClientRect().height || 220

    startPointerDrag({
      e,
      cursor: 'row-resize',
      cleanupKey: 'result',
      setActive: setIsResizingResult,
      onMove: (moveEvent) => {
        const deltaY = startY - moveEvent.clientY
        setResultHeight(clampResultHeight(startHeight + deltaY))
      }
    })
  }

  const handleResultResizeDoubleClick = () => {
    if (!resultOpen) return
    const paneHeight =
      codePaneRef.current?.getBoundingClientRect().height || 620
    if (resultHeight !== null) {
      setResultHeight(null)
    } else {
      setResultHeight(clampResultHeight(paneHeight * 0.65))
    }
  }

  const handleResultResizeKeyDown = (e) => {
    if (!resultOpen) return
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return

    e.preventDefault()
    const currentHeight =
      resultHeight ||
      resultDrawerRef.current?.getBoundingClientRect().height ||
      220
    const delta = e.key === 'ArrowUp' ? 28 : -28
    setResultHeight(clampResultHeight(currentHeight + delta))
  }

  /* =========================================================
     CODE CHANGE
  ========================================================= */

  const handleCodeChange = (value) => {
    setCodes((prev) => ({
      ...prev,
      [language]: value || ''
    }))

    setCodeSaved(false)

    setRestoredDraft(false)

    if (result) {
      setResult(null)
      setResultType(null)
      setResultOpen(false)
    }
  }

  /* =========================================================
     LANGUAGE CHANGE
  ========================================================= */

  const handleLanguageChange = (
    newLanguage
  ) => {
    setLanguage(newLanguage)

    setSelectedTestCase(0)

    clearResult()

    const savedCode =
      localStorage.getItem(
        getStorageKey(id, newLanguage)
      )

    if (
      savedCode !== null &&
      savedCode !==
      problemStarterCodes[newLanguage]
    ) {
      setRestoredDraft(true)
    } else {
      setRestoredDraft(false)
    }
  }

  /* =========================================================
     MANUAL SAVE
  ========================================================= */

  const saveCodeManually = () => {
    if (!id) return

    try {
      localStorage.setItem(
        getStorageKey(id, language),
        code
      )

      setCodeSaved(true)

    } catch (error) {
      console.error(
        'Manual save failed:',
        error
      )
    }
  }

  /* =========================================================
     RESET CODE
  ========================================================= */

  const resetCode = () => {
    const shouldReset =
      window.confirm(
        `Reset ${languageLabels[language]} code to the starter code? Your saved draft for this language will also be replaced.`
      )

    if (!shouldReset) return

    const defaultCode =
      problemStarterCodes[language]

    setCodes((prev) => ({
      ...prev,
      [language]: defaultCode
    }))

    localStorage.setItem(
      getStorageKey(id, language),
      defaultCode
    )

    setCodeSaved(true)

    setRestoredDraft(false)

    clearResult()
  }

  /* =========================================================
     FULLSCREEN
  ========================================================= */

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await editorPanelRef.current?.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch (error) {
      console.error(
        'Fullscreen error:',
        error
      )
    }
  }

  /* =========================================================
     FAVORITE
  ========================================================= */

  const toggleFavorite = async () => {
    if (!id || favoriteLoading) return

    try {
      setFavoriteLoading(true)

      if (isFavorite) {
        const response =
          await api.delete(
            `/problem/favorite/${id}`
          )

        console.log(
          'Remove Favorite:',
          response.data
        )

        setIsFavorite(false)

      } else {
        const response =
          await api.post(
            `/problem/favorite/${id}`
          )

        console.log(
          'Add Favorite:',
          response.data
        )

        setIsFavorite(true)
      }

    } catch (error) {
      console.error(
        'Favorite Error:',
        error.response?.data || error
      )

      window.alert(
        error.response?.data?.message ||
        'Could not update favorite. Please try again.'
      )

    } finally {
      setFavoriteLoading(false)
    }
  }

  /* =========================================================
     RUN CODE
  ========================================================= */

  const runCode = async () => {
    setSelectedResultCase(0)

    if (!code.trim()) {
      setResult({
        success: false,
        status: 'error',
        message:
          'Please write some code first.'
      })

      setResultType('run')
      setResultOpen(true)
      return
    }

    try {
      setRunLoading(true)

      setResult(null)

      setResultType('run')
      setResultOpen(true)

      const response =
        await api.post(
          `/submission/run/${id}`,
          {
            code,
            language
          }
        )

      console.log(
        'Run Code Result:',
        response.data
      )

      setResult(response.data)

    } catch (error) {
      console.error(
        'Run Code Error:',
        error.response?.data ||
        error
      )

      setResult({
        success: false,
        status: 'error',
        message:
          error.response?.data
            ?.message ||
          error.response?.data ||
          'Something went wrong while running your code.'
      })

      setResultType('run')

    } finally {
      setRunLoading(false)
    }
  }

  /* =========================================================
     CUSTOM TEST
  ========================================================= */

  const runCustomCode = async () => {
    if (!code.trim()) {
      setResult({
        success: false,
        status: 'error',
        message:
          'Please write some code first.'
      })

      setResultType('custom')
      setResultOpen(true)
      return
    }

    if (!customInput.trim()) {
      setResult({
        success: false,
        status: 'error',
        message:
          'Please enter some custom input first.'
      })

      setResultType('custom')
      setResultOpen(true)
      return
    }

    try {
      setCustomLoading(true)

      setResult(null)

      setResultType('custom')
      setResultOpen(true)

      const response =
        await api.post(
          `/submission/run-custom/${id}`,
          {
            code,
            language,
            input: customInput
          }
        )

      console.log(
        'Custom Code Result:',
        response.data
      )

      setResult(response.data)

    } catch (error) {
      console.error(
        'Custom Code Error:',
        error.response?.data ||
        error
      )

      setResult({
        success: false,
        status: 'error',
        message:
          error.response?.data
            ?.message ||
          error.response?.data ||
          'Something went wrong while running custom code.'
      })

      setResultType('custom')

    } finally {
      setCustomLoading(false)
    }
  }

  /* =========================================================
     SUBMIT CODE
  ========================================================= */

  const submitCode = async () => {
    setSelectedResultCase(0)

    if (!code.trim()) {
      setResult({
        success: false,
        status: 'error',
        message:
          'Please write some code first.'
      })

      setResultType('submit')
      setResultOpen(true)
      return
    }

    try {
      setSubmitLoading(true)

      setResult(null)

      setResultType('submit')
      setResultOpen(true)

      saveCodeManually()

      const response =
        await api.post(
          `/submission/submit/${id}`,
          {
            code,
            language
          }
        )

      console.log(
        'Submit Result:',
        response.data
      )

      setResult(response.data)

      try {
        const solvedResponse =
          await api.get(
            '/submission/solved-problems'
          )

        setSolvedProblems(
          solvedResponse.data
            .solvedProblems || []
        )
      } catch (solvedError) {
        console.error(
          'Could not refresh solved problems:',
          solvedError
        )
      }

      await fetchRecentSubmissions()

    } catch (error) {
      console.error(
        'Submit Code Error:',
        error.response?.data ||
        error
      )

      setResult({
        success: false,
        status: 'error',
        message:
          error.response?.data
            ?.message ||
          error.response?.data ||
          'Something went wrong while submitting your code.'
      })

      setResultType('submit')

    } finally {
      setSubmitLoading(false)
    }
  }

  /* =========================================================
     DISCUSSIONS
  ========================================================= */

  const fetchDiscussions = async () => {
    if (!id) return

    try {
      setDiscussionLoading(true)
      setDiscussionError('')

      const response =
        await api.get(
          `/discussion/problem/${id}`
        )

      const data = response.data

      let discussionList = []

      if (Array.isArray(data)) {
        discussionList = data
      } else if (
        Array.isArray(data.discussions)
      ) {
        discussionList = data.discussions
      } else if (
        Array.isArray(data.result)
      ) {
        discussionList = data.result
      }

      setDiscussions(discussionList)

    } catch (error) {
      console.error(
        'Could not load discussions:',
        error.response?.data || error
      )

      setDiscussionError(
        error.response?.data?.message ||
        'Could not load discussions.'
      )

      setDiscussions([])

    } finally {
      setDiscussionLoading(false)
    }
  }

  useEffect(() => {
    if (!id) return

    let cancelled = false

    const loadDiscussions = async () => {
      try {
        const response =
          await api.get(
            `/discussion/problem/${id}`
          )

        if (cancelled) return

        const data = response.data
        let discussionList = []

        if (Array.isArray(data)) {
          discussionList = data
        } else if (Array.isArray(data.discussions)) {
          discussionList = data.discussions
        } else if (Array.isArray(data.result)) {
          discussionList = data.result
        }

        setDiscussions(discussionList)
      } catch (error) {
        console.error(
          'Could not load discussions:',
          error.response?.data || error
        )

        if (!cancelled) {
          setDiscussionError(
            error.response?.data?.message ||
            'Could not load discussions.'
          )
          setDiscussions([])
        }
      } finally {
        if (!cancelled) {
          setDiscussionLoading(false)
        }
      }
    }

    loadDiscussions()

    return () => {
      cancelled = true
    }
  }, [id])

  /* =========================================================
     CREATE DISCUSSION
  ========================================================= */

  const deleteDiscussion = async (discussionId) => {
    if (!window.confirm('Delete this discussion?')) return

    try {
      await api.delete(`/discussion/${discussionId}`)
      setDiscussions((prev) =>
        prev.filter((d) => d._id !== discussionId)
      )
      if (expandedDiscussionId === discussionId) {
        setExpandedDiscussionId(null)
      }
    } catch (error) {
      setDiscussionError(
        error.response?.data?.message ||
        'Could not delete discussion.'
      )
    }
  }

  const fetchCommentsForDiscussion = async (discussionId) => {
    try {
      setCommentsLoadingId(discussionId)
      setCommentErrorById((prev) => ({ ...prev, [discussionId]: '' }))

      const response = await api.get(`/comment/discussion/${discussionId}`)
      const list = response.data?.comments || []
      setCommentsByDiscussion((prev) => ({
        ...prev,
        [discussionId]: list
      }))
    } catch (error) {
      setCommentErrorById((prev) => ({
        ...prev,
        [discussionId]:
          error.response?.data?.message || 'Could not load comments.'
      }))
    } finally {
      setCommentsLoadingId(null)
    }
  }

  const toggleDiscussionComments = async (discussionId) => {
    if (expandedDiscussionId === discussionId) {
      setExpandedDiscussionId(null)
      return
    }
    setExpandedDiscussionId(discussionId)
    await fetchCommentsForDiscussion(discussionId)
  }

  const createComment = async (discussionId) => {
    const content = (commentInputs[discussionId] || '').trim()
    if (!content) {
      setCommentErrorById((prev) => ({
        ...prev,
        [discussionId]: 'Please write a comment first.'
      }))
      return
    }

    try {
      setCommentPostingId(discussionId)
      setCommentErrorById((prev) => ({ ...prev, [discussionId]: '' }))

      await api.post('/comment', { discussionId, content })
      setCommentInputs((prev) => ({ ...prev, [discussionId]: '' }))
      await fetchCommentsForDiscussion(discussionId)
      setDiscussions((prev) =>
        prev.map((d) =>
          d._id === discussionId
            ? { ...d, commentsCount: (d.commentsCount || 0) + 1 }
            : d
        )
      )
    } catch (error) {
      setCommentErrorById((prev) => ({
        ...prev,
        [discussionId]:
          error.response?.data?.message || 'Could not post comment.'
      }))
    } finally {
      setCommentPostingId(null)
    }
  }

  const deleteComment = async (discussionId, commentId) => {
    try {
      await api.delete(`/comment/${commentId}`)
      setCommentsByDiscussion((prev) => ({
        ...prev,
        [discussionId]: (prev[discussionId] || []).filter(
          (c) => c._id !== commentId
        )
      }))
      setDiscussions((prev) =>
        prev.map((d) =>
          d._id === discussionId
            ? { ...d, commentsCount: Math.max(0, (d.commentsCount || 1) - 1) }
            : d
        )
      )
    } catch (error) {
      setCommentErrorById((prev) => ({
        ...prev,
        [discussionId]:
          error.response?.data?.message || 'Could not delete comment.'
      }))
    }
  }

  const createDiscussion = async () => {
    const content =
      discussionContent.trim()

    if (!content) {
      setDiscussionError(
        'Please write something before posting.'
      )
      return
    }

    if (content.length < 5) {
      setDiscussionError(
        'Discussion must contain at least 5 characters.'
      )
      return
    }

    try {
      setDiscussionPosting(true)
      setDiscussionError('')

      await api.post(
        '/discussion',
        {
          problemId: id,
          content
        }
      )

      setDiscussionContent('')

      await fetchDiscussions()

    } catch (error) {
      console.error(
        'Create Discussion Error:',
        error.response?.data || error
      )

      setDiscussionError(
        error.response?.data?.message ||
        'Could not create discussion.'
      )

    } finally {
      setDiscussionPosting(false)
    }
  }

  /* =========================================================
     RECENT SUBMISSIONS
  ========================================================= */

  const fetchRecentSubmissions =
    async () => {
      try {
        setSubmissionsLoading(true)

        const response =
          await api.get(
            '/submission/my'
          )

        const data =
          response.data

        let submissions = []

        if (Array.isArray(data)) {
          submissions = data
        } else if (
          Array.isArray(
            data.submissions
          )
        ) {
          submissions =
            data.submissions
        } else if (
          Array.isArray(
            data.result
          )
        ) {
          submissions =
            data.result
        }

        const currentProblemSubmissions =
          submissions.filter(
            (submission) => {
              const submissionProblemId =
                submission.problemId?._id ||
                submission.problemId

              return (
                submissionProblemId?.toString() ===
                id?.toString()
              )
            }
          )

        setRecentSubmissions(
          currentProblemSubmissions
        )

        setSubmissionPage(1)

      } catch (error) {
        console.error(
          'Could not load recent submissions:',
          error
        )

        setRecentSubmissions([])

      } finally {
        setSubmissionsLoading(false)
      }
    }

  useEffect(() => {
    if (!id) return

    let cancelled = false

    const loadRecentSubmissions = async () => {
      try {
        const response =
          await api.get(
            '/submission/my'
          )

        if (cancelled) return

        const data = response.data
        let submissions = []

        if (Array.isArray(data)) {
          submissions = data
        } else if (Array.isArray(data.submissions)) {
          submissions = data.submissions
        } else if (Array.isArray(data.result)) {
          submissions = data.result
        }

        const currentProblemSubmissions =
          submissions.filter(
            (submission) => {
              const submissionProblemId =
                submission.problemId?._id ||
                submission.problemId

              return (
                submissionProblemId?.toString() ===
                id?.toString()
              )
            }
          )

        setRecentSubmissions(
          currentProblemSubmissions
        )
        setSubmissionPage(1)
      } catch (error) {
        console.error(
          'Could not load recent submissions:',
          error
        )

        if (!cancelled) {
          setRecentSubmissions([])
        }
      } finally {
        if (!cancelled) {
          setSubmissionsLoading(false)
        }
      }
    }

    loadRecentSubmissions()

    return () => {
      cancelled = true
    }
  }, [id])

  /* =========================================================
     SUBMISSION FILTER + PAGINATION
  ========================================================= */

  const filteredSubmissions =
    recentSubmissions.filter((submission) => {
      const status =
        normalizeSubmissionStatus(
          submission.status
        )

      const languageMatches =
        submissionLanguageFilter === 'all' ||
        submission.language ===
        submissionLanguageFilter

      const statusMatches =
        submissionStatusFilter === 'all' ||
        status === submissionStatusFilter

      return languageMatches && statusMatches
    })

  const submissionTotalPages = Math.max(
    1,
    Math.ceil(
      filteredSubmissions.length /
      submissionPageSize
    )
  )

  const safeSubmissionPage = Math.min(
    submissionPage,
    submissionTotalPages
  )

  const submissionStartIndex =
    (safeSubmissionPage - 1) *
    submissionPageSize

  const paginatedSubmissions =
    filteredSubmissions.slice(
      submissionStartIndex,
      submissionStartIndex +
      submissionPageSize
    )

  const submissionStartNumber =
    filteredSubmissions.length === 0
      ? 0
      : submissionStartIndex + 1

  const submissionEndNumber =
    Math.min(
      submissionStartIndex +
      submissionPageSize,
      filteredSubmissions.length
    )

  useEffect(() => {
    shortcutHandlersRef.current = {
      runCode,
      submitCode,
      saveCodeManually
    }
  })

  /* =========================================================
     RESULT DATA
  ========================================================= */

  const statusInfo =
    getStatusInfo(
      result,
      resultType
    )

  const resultTests =
    Array.isArray(
      result?.result
    )
      ? result.result
      : []

  const safeSelectedResultCase =
    resultTests.length > 0
      ? Math.min(selectedResultCase, resultTests.length - 1)
      : 0

  const activeResultTestCase =
    resultTests[safeSelectedResultCase] || null

  const activeVisibleTestCase =
    problem?.visibleTestCases?.[safeSelectedResultCase] || null

  const activeCasePassed =
    activeResultTestCase?.status?.id === 3

  const resultSubmission =
    result?.submission

  const passedCount =
    resultType === 'run'
      ? result?.testCasesPassed ??
      resultTests.filter(
        (test) =>
          test.status?.id === 3
      ).length
      : resultType === 'custom'
        ? result?.status ===
          'accepted'
          ? 1
          : 0
        : resultSubmission
          ?.testCasesPassed ??
        0

  const totalCount =
    resultType === 'run'
      ? result?.testCasesTotal ??
      resultTests.length
      : resultType === 'custom'
        ? 1
        : resultSubmission
          ?.testCasesTotal ??
        0

  const runtime =
    resultType === 'run'
      ? resultTests.length
        ? Math.max(
          ...resultTests.map(
            (test) =>
              Number(
                test.time || 0
              ) * 1000
          )
        )
        : 0
      : resultType === 'custom'
        ? Number(
          result?.runtime || 0
        )
        : Number(
          resultSubmission
            ?.runtime || 0
        )

  const memory =
    resultType === 'run'
      ? resultTests.length
        ? Math.max(
          ...resultTests.map(
            (test) =>
              Number(
                test.memory || 0
              )
          )
        )
        : 0
      : resultType === 'custom'
        ? Number(
          result?.memory || 0
        )
        : Number(
          resultSubmission
            ?.memory || 0
        )

  /* =========================================================
     TEST CASE ERROR
  ========================================================= */

  const getTestCaseError =
    (testCase) => {
      if (
        testCase.compile_output
      ) {
        return testCase.compile_output
      }

      if (testCase.stderr) {
        return testCase.stderr
      }

      if (testCase.message) {
        return testCase.message
      }

      return ''
    }

  const activeCaseErrorText =
    activeResultTestCase
      ? getTestCaseError(activeResultTestCase)
      : ''

  /* =========================================================
     FORMAT SUBMISSION STATUS
  ========================================================= */

  const formatSubmissionStatus =
    (status) => ({
      key: normalizeSubmissionStatus(status),
      label: getStatusLabel(status),
      icon: getStatusIcon(status),
      className: getStatusClassName(status)
    })

  /* =========================================================
     RIGHT-PANEL SUBMISSION VIEWER TAB
  ========================================================= */

  const openSubmissionTab = async (submissionOrId, forceRefresh = false) => {
    const submissionObj =
      typeof submissionOrId === 'string'
        ? { _id: submissionOrId }
        : submissionOrId

    const submissionId = submissionObj?._id
    if (!submissionId) return

    activeSubmissionRequestRef.current = submissionId
    setActiveRightTab('submission')
    setSubmissionCodeCopied(false)
    setViewedSubmissionError('')
    setViewedSubmission((prev) => ({
      ...(prev && prev._id === submissionId ? prev : {}),
      ...submissionObj
    }))

    if (!forceRefresh && typeof submissionObj.code === 'string') {
      setViewedSubmissionLoading(false)
      return
    }

    try {
      setViewedSubmissionLoading(true)
      const response = await api.get(`/submission/${submissionId}`)

      if (activeSubmissionRequestRef.current !== submissionId) return

      const fetchedSubmission = response.data?.submission || response.data
      setViewedSubmission(fetchedSubmission)
    } catch (err) {
      if (activeSubmissionRequestRef.current !== submissionId) return

      console.error('Submission Details Error:', err)
      setViewedSubmissionError(
        err.response?.data?.message || 'Failed to load submission details'
      )
    } finally {
      if (activeSubmissionRequestRef.current === submissionId) {
        setViewedSubmissionLoading(false)
      }
    }
  }

  const closeSubmissionTab = () => {
    activeSubmissionRequestRef.current = null
    setViewedSubmission(null)
    setViewedSubmissionError('')
    setViewedSubmissionLoading(false)
    setSubmissionCodeCopied(false)
    setActiveRightTab('code')
  }

  const handleCopySubmissionCode = async () => {
    if (!viewedSubmission?.code) return

    try {
      await navigator.clipboard.writeText(viewedSubmission.code)
      setSubmissionCodeCopied(true)
      setTimeout(() => {
        setSubmissionCodeCopied(false)
      }, 2000)
    } catch (err) {
      console.error('Copy submission code failed:', err)
    }
  }

  const loadViewedCodeIntoEditor = () => {
    if (!viewedSubmission?.code) return

    const targetLang = normalizeLanguageKey(viewedSubmission.language)
    const nextLang = languageLabels[targetLang] ? targetLang : language

    setCodes((prev) => ({
      ...prev,
      [nextLang]: viewedSubmission.code
    }))
    setLanguage(nextLang)
    localStorage.setItem(getStorageKey(id, nextLang), viewedSubmission.code)
    setCodeSaved(true)
    setRestoredDraft(false)
    setActiveRightTab('code')
  }

  const viewedStatus = viewedSubmission
    ? formatSubmissionStatus(viewedSubmission.status)
    : null

  const viewedPassedCount = viewedSubmission
    ? getSubmissionPassedCount(viewedSubmission)
    : null

  const viewedTotalCount = viewedSubmission
    ? getSubmissionTotalCount(viewedSubmission)
    : null

  /* =========================================================
     MONACO NEXUS THEME
  ========================================================= */

  const handleEditorWillMount = (monaco) => {
    monaco.editor.defineTheme('nexus-dark', {
      base: 'vs-dark',
      inherit: false,

      colors: {
        /* Main editor */
        'editor.background': '#080D16',
        'editor.foreground': '#E6EAF2',

        /* Line numbers */
        'editorLineNumber.foreground': '#3E4A61',
        'editorLineNumber.activeForeground': '#8B7CFF',

        /* Current line */
        'editor.lineHighlightBackground': '#10182A',
        'editor.lineHighlightBorder': '#202A40',

        /* Cursor */
        'editorCursor.foreground': '#7C6CFF',

        /* Selection */
        'editor.selectionBackground': '#40358A',
        'editor.inactiveSelectionBackground': '#29245C',

        /* Whitespace / indentation */
        'editorWhitespace.foreground': '#263044',
        'editorIndentGuide.background1': '#182133',
        'editorIndentGuide.activeBackground1': '#394665',

        /* Scrollbar */
        'scrollbarSlider.background': '#303B52',
        'scrollbarSlider.hoverBackground': '#4A5872',
        'scrollbarSlider.activeBackground': '#6558B8',

        /* Autocomplete */
        'editorSuggestWidget.background': '#0E1522',
        'editorSuggestWidget.border': '#303B55',
        'editorSuggestWidget.selectedBackground': '#29235E',

        /* Hover */
        'editorHoverWidget.background': '#0E1522',
        'editorHoverWidget.border': '#303B55',

        /* Brackets */
        'editorBracketMatch.background': '#29235E',
        'editorBracketMatch.border': '#796BFF',

        /* Find */
        'editor.findMatchBackground': '#40358A',
        'editor.findMatchHighlightBackground': '#29245C',
      },

      rules: [
        /* Comments */
        {
          token: 'comment',
          foreground: '667085',
          fontStyle: 'italic',
        },

        /* Keywords */
        {
          token: 'keyword',
          foreground: 'C792EA',
        },

        /* Control keywords */
        {
          token: 'keyword.control',
          foreground: 'FF7AB2',
        },

        /* Types */
        {
          token: 'type',
          foreground: '82AAFF',
        },

        /* Classes */
        {
          token: 'type.identifier',
          foreground: '89DDFF',
        },

        /* Strings */
        {
          token: 'string',
          foreground: 'C3E88D',
        },

        /* Numbers */
        {
          token: 'number',
          foreground: 'F78C6C',
        },

        /* Functions */
        {
          token: 'function',
          foreground: '82AAFF',
        },

        /* Operators */
        {
          token: 'operator',
          foreground: '89DDFF',
        },

        /* Variables */
        {
          token: 'variable',
          foreground: 'EEFFFF',
        },

        /* Constants */
        {
          token: 'constant',
          foreground: 'F78C6C',
        },
      ],
    })
  }

  const isExecuting =
    runLoading ||
    customLoading ||
    submitLoading

  /* =========================================================
     LOADING
  ========================================================= */

  if (problemLoading) {
    return (
      <div className="p-6">
        <p>Loading problem...</p>
      </div>
    )
  }

  if (problemError || !problem) {
    return (
      <div className="p-6 max-w-xl mx-auto">
        <div className="card bg-base-100 shadow-xl p-6 text-center space-y-4">
          <h2 className="text-xl font-semibold text-error">
            Unable to load problem
          </h2>
          <p className="opacity-75">
            {problemError?.message || 'Problem not found.'}
          </p>
          <div className="flex justify-center gap-3">
            {problemError?.status === 401 && (
              <Link to="/login" className="btn btn-primary btn-sm">
                Log In
              </Link>
            )}
            <Link to="/problems" className="btn btn-outline btn-sm">
              ← Back to Problems
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="problem-page pb-6">

      {/* =====================================================
          TOP WORKSPACE BAR (TABS + FAVORITE)
      ===================================================== */}

      <div className="problem-topbar">

        <div className="problem-tabs" role="tablist" aria-label="Problem sections">

          <button
            type="button"
            role="tab"
            aria-selected={problemTab === 'description'}
            className={`problem-tab ${problemTab === 'description' ? 'active' : ''}`}
            onClick={() => setProblemTab('description')}
          >
            Description
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={problemTab === 'testcase'}
            className={`problem-tab ${problemTab === 'testcase' ? 'active' : ''}`}
            onClick={() => setProblemTab('testcase')}
          >
            Test Case
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={problemTab === 'custom'}
            className={`problem-tab ${problemTab === 'custom' ? 'active' : ''}`}
            onClick={() => setProblemTab('custom')}
          >
            Custom Test
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={problemTab === 'submissions'}
            className={`problem-tab ${problemTab === 'submissions' ? 'active' : ''}`}
            onClick={() => setProblemTab('submissions')}
          >
            My Submission
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={problemTab === 'discussion'}
            className={`problem-tab ${problemTab === 'discussion' ? 'active' : ''}`}
            onClick={() => setProblemTab('discussion')}
          >
            Discussion
          </button>

        </div>

        <button
          type="button"
          className={`btn btn-sm problem-favorite-btn ${isFavorite
              ? 'btn-warning'
              : 'btn-outline'
            }`}
          onClick={toggleFavorite}
          disabled={favoriteLoading}
          title={
            isFavorite
              ? 'Remove from favorites'
              : 'Add to favorites'
          }
        >
          {favoriteLoading
            ? '⟳ Updating...'
            : isFavorite
              ? '★ Favorited'
              : '☆ Favorite'}
        </button>

      </div>

      {/* =====================================================
          MAIN WORKSPACE
      ===================================================== */}

      <div
        ref={workspaceGridRef}
        style={{ '--workspace-left-ratio': leftSplitRatio }}
        className={`problem-workspace-grid ${isResizingSplit ? 'is-resizing-split' : ''}`}
      >

        {/* ===================================================
            LEFT PANEL (ACTIVE TAB VIEW)
        =================================================== */}

        <div className="card bg-base-100 shadow-xl problem-left-card">

          <div className="p-6 problem-left-scroll">

            {problemTab === 'description' && (
              <>
            {/* TITLE + SOLVED */}

            <div className="flex items-center gap-3 mb-3 flex-wrap">

              <h1 className="text-2xl font-bold">
                {problem.title}
              </h1>

              {isSolved && (
                <span className="text-success font-semibold">
                  ✓ Solved
                </span>
              )}

            </div>

            {/* DIFFICULTY + TAGS */}

            <div className="flex items-center gap-2 mb-5 flex-wrap">

              <span
                className={`badge ${problem.difficulty ===
                    'easy'
                    ? 'badge-success'
                    : problem.difficulty ===
                      'medium'
                      ? 'badge-warning'
                      : 'badge-error'
                  }`}
              >
                {problem.difficulty
                  ?.charAt(0)
                  .toUpperCase() +
                  problem.difficulty?.slice(
                    1
                  )}
              </span>

              {problem.tags?.map(
                (tag) => (
                  <span
                    key={tag}
                    className="badge badge-outline"
                  >
                    {tag}
                  </span>
                )
              )}

            </div>

            {/* DESCRIPTION */}

            <p className="problem-description-text whitespace-pre-wrap">
              {problem.description}
            </p>

            {/* =================================================
                EXAMPLES
            ================================================= */}

            {Array.isArray(
              problem.examples
            ) &&
              problem.examples.length >
              0 && (

                <div className="mt-8">

                  <h2 className="text-xl font-semibold mb-4">
                    Examples
                  </h2>

                  <div className="space-y-4">

                    {problem.examples.map(
                      (
                        example,
                        index
                      ) => (

                        <div
                          key={index}
                          className="bg-base-200 rounded-lg p-4"
                        >

                          <div className="font-semibold mb-3">
                            Example{' '}
                            {index + 1}
                          </div>

                          {example.input !==
                            undefined && (
                              <div className="mb-3">

                                <div className="text-sm opacity-60 mb-1">
                                  Input
                                </div>

                                <pre className="bg-base-300 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap">
                                  {String(
                                    example.input
                                  )}
                                </pre>

                              </div>
                            )}

                          {example.output !==
                            undefined && (
                              <div className="mb-3">

                                <div className="text-sm opacity-60 mb-1">
                                  Output
                                </div>

                                <pre className="bg-base-300 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap">
                                  {String(
                                    example.output
                                  )}
                                </pre>

                              </div>
                            )}

                          {example.explanation && (
                            <div>

                              <div className="text-sm opacity-60 mb-1">
                                Explanation
                              </div>

                              <p>
                                {
                                  example.explanation
                                }
                              </p>

                            </div>
                          )}

                        </div>

                      )
                    )}

                  </div>

                </div>
              )}

            {/* =================================================
                CONSTRAINTS
            ================================================= */}

            {problem.constraints &&
              (Array.isArray(
                problem.constraints
              ) ||
                typeof problem.constraints ===
                'string') && (

                <div className="mt-8">

                  <h2 className="text-xl font-semibold mb-3">
                    Constraints
                  </h2>

                  {Array.isArray(
                    problem.constraints
                  ) ? (
                    <ul className="list-disc ml-5 space-y-2 text-base-content/80">

                      {problem.constraints.map(
                        (
                          constraint,
                          index
                        ) => (
                          <li key={index}>
                            {constraint}
                          </li>
                        )
                      )}

                    </ul>
                  ) : (
                    <p className="whitespace-pre-wrap text-base-content/80">
                      {
                        problem.constraints
                      }
                    </p>
                  )}

                </div>
              )}

            {/* =================================================
                HINTS
            ================================================= */}

            {Array.isArray(
              problem.hints
            ) &&
              problem.hints.length >
              0 && (

                <div className="mt-8">

                  <button
                    className="btn btn-outline w-full justify-between"
                    onClick={() =>
                      setShowHints(
                        (prev) => !prev
                      )
                    }
                  >
                    <span>
                      💡 Hints
                    </span>

                    <span>
                      {showHints
                        ? '▲'
                        : '▼'}
                    </span>
                  </button>

                  {showHints && (
                    <div className="mt-3 space-y-2">

                      {problem.hints.map(
                        (
                          hint,
                          index
                        ) => (

                          <div
                            key={index}
                            className="collapse collapse-arrow bg-base-200"
                          >

                            <input
                              type="checkbox"
                              checked={
                                openHint ===
                                index
                              }
                              onChange={() =>
                                setOpenHint(
                                  openHint ===
                                    index
                                    ? null
                                    : index
                                )
                              }
                            />

                            <div className="collapse-title font-medium">
                              Hint{' '}
                              {index + 1}
                            </div>

                            <div className="collapse-content">

                              <p>
                                {typeof hint ===
                                  'string'
                                  ? hint
                                  : hint.text ||
                                  hint.content ||
                                  ''}
                              </p>

                            </div>

                          </div>

                        )
                      )}

                    </div>
                  )}

                </div>
              )}

            {/* =================================================
                SOLUTION
            ================================================= */}

            {problem.solution && (

              <div className="mt-8">

                <button
                  className="btn btn-outline w-full justify-between"
                  onClick={() =>
                    setShowSolution(
                      (prev) => !prev
                    )
                  }
                >
                  <span>
                    📖 Solution / Editorial
                  </span>

                  <span>
                    {showSolution
                      ? '▲'
                      : '▼'}
                  </span>
                </button>

                {showSolution && (
                  <div className="mt-3 bg-base-200 rounded-lg p-4">

                    <pre className="whitespace-pre-wrap leading-relaxed">
                      {typeof problem.solution ===
                        'string'
                        ? problem.solution
                        : problem.solution.content ||
                        problem.solution.text ||
                        ''}
                    </pre>

                  </div>
                )}

              </div>
            )}

              </>
            )}

            {/* =================================================
                TEST CASE TAB
            ================================================= */}

            {problemTab === 'testcase' && (
              <div>
                <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
                  <div>
                    <h2 className="text-xl font-semibold">
                      Test Cases
                    </h2>
                    <p className="text-sm opacity-60 mt-1">
                      Inspect visible sample cases for this problem.
                    </p>
                  </div>
                </div>

                {problem.visibleTestCases?.length > 0 ? (
                  <div>
                    <div className="flex gap-2 mb-4 flex-wrap">
                      {problem.visibleTestCases.map((_, index) => (
                        <button
                          key={index}
                          className={`btn btn-sm ${selectedTestCase === index
                              ? 'btn-primary'
                              : 'btn-outline'
                            }`}
                          onClick={() => setSelectedTestCase(index)}
                        >
                          Case {index + 1}
                        </button>
                      ))}
                    </div>

                    {problem.visibleTestCases[selectedTestCase] && (
                      <div className="bg-base-200 rounded-lg p-4">
                        <div className="mb-5">
                          <div className="text-sm opacity-60 mb-2">
                            Input
                          </div>

                          <pre className="bg-base-300 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap">
                            {problem.visibleTestCases[selectedTestCase].input}
                          </pre>
                        </div>

                        <div className="mb-5">
                          <div className="text-sm opacity-60 mb-2">
                            Expected Output
                          </div>

                          <pre className="bg-base-300 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap">
                            {problem.visibleTestCases[selectedTestCase].output}
                          </pre>
                        </div>

                        {problem.visibleTestCases[selectedTestCase].explanation && (
                          <div>
                            <div className="text-sm opacity-60 mb-2">
                              Explanation
                            </div>

                            <p className="leading-relaxed">
                              {problem.visibleTestCases[selectedTestCase].explanation}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-base-200 rounded-lg p-4 text-base-content/60">
                    No visible test cases available.
                  </div>
                )}
              </div>
            )}

            {/* =================================================
                CUSTOM TEST TAB
            ================================================= */}

            {problemTab === 'custom' && (
              <div>
                <h2 className="text-xl font-semibold">
                  Custom Test Input
                </h2>

                <p className="text-sm opacity-60 mt-1 mb-4">
                  Enter your own input and run your current code against it. Results appear in the console below the editor.
                </p>

                <div className="bg-base-200 rounded-lg p-4">
                  <textarea
                    className="textarea textarea-bordered w-full min-h-48 font-mono"
                    placeholder={'Example:\n[2,7,11,15]\n9'}
                    value={customInput}
                    onChange={(e) => {
                      setCustomInput(e.target.value)

                      if (resultType === 'custom') {
                        clearResult()
                      }
                    }}
                    disabled={isExecuting}
                  />

                  <div className="flex flex-wrap gap-2 mt-4">
                    <button
                      className="btn btn-sm btn-outline"
                      onClick={() => {
                        const firstCase = problem.visibleTestCases?.[0]
                        if (firstCase) {
                          setCustomInput(firstCase.input)
                        }
                      }}
                      disabled={!problem.visibleTestCases?.length || isExecuting}
                    >
                      Use Case 1 Input
                    </button>

                    <button
                      className="btn btn-sm btn-primary"
                      onClick={runCustomCode}
                      disabled={isExecuting}
                    >
                      {customLoading ? 'Running...' : '▶ Run Custom Test'}
                    </button>

                    <button
                      className="btn btn-sm btn-ghost"
                      onClick={() => {
                        setCustomInput('')
                        if (resultType === 'custom') {
                          clearResult()
                        }
                      }}
                      disabled={isExecuting}
                    >
                      Clear Input
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* =================================================
                MY SUBMISSION TAB
            ================================================= */}

            {problemTab === 'submissions' && (
              <div>
                <div className="flex items-center justify-between mb-4 gap-4 flex-wrap">
                  <div>
                    <h2 className="text-xl font-semibold">
                      My Submissions
                    </h2>

                    <p className="text-sm opacity-60 mt-1">
                      Your submission history for this problem.
                    </p>
                  </div>

                  <button
                    className="btn btn-sm btn-outline"
                    onClick={fetchRecentSubmissions}
                    disabled={submissionsLoading}
                  >
                    {submissionsLoading ? 'Loading...' : '↻ Refresh'}
                  </button>
                </div>

                {recentSubmissions.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5">
                    <select
                      className="select select-bordered w-full"
                      value={submissionStatusFilter}
                      onChange={(e) => {
                        setSubmissionStatusFilter(e.target.value)
                        setSubmissionPage(1)
                      }}
                    >
                      <option value="all">All Statuses</option>
                      <option value="accepted">Accepted</option>
                      <option value="wrong">Wrong Answer</option>
                      <option value="compile_error">Compilation Error</option>
                      <option value="runtime_error">Runtime Error</option>
                      <option value="tle">Time Limit Exceeded</option>
                      <option value="pending">Pending</option>
                    </select>

                    <select
                      className="select select-bordered w-full"
                      value={submissionLanguageFilter}
                      onChange={(e) => {
                        setSubmissionLanguageFilter(e.target.value)
                        setSubmissionPage(1)
                      }}
                    >
                      <option value="all">All Languages</option>
                      <option value="c++">C++</option>
                      <option value="java">Java</option>
                      <option value="javascript">JavaScript</option>
                    </select>

                    <select
                      className="select select-bordered w-full"
                      value={submissionPageSize}
                      onChange={(e) => {
                        setSubmissionPageSize(Number(e.target.value))
                        setSubmissionPage(1)
                      }}
                    >
                      <option value="5">5 per page</option>
                      <option value="10">10 per page</option>
                      <option value="20">20 per page</option>
                    </select>
                  </div>
                )}

                {submissionsLoading ? (
                  <div className="text-center p-6 opacity-60">
                    Loading submissions...
                  </div>
                ) : recentSubmissions.length === 0 ? (
                  <div className="text-center p-6 opacity-60">
                    No submissions for this problem yet.
                  </div>
                ) : filteredSubmissions.length === 0 ? (
                  <div className="text-center p-6">
                    <p className="opacity-60 mb-3">
                      No submissions match these filters.
                    </p>

                    <button
                      className="btn btn-sm btn-outline"
                      onClick={() => {
                        setSubmissionStatusFilter('all')
                        setSubmissionLanguageFilter('all')
                        setSubmissionPage(1)
                      }}
                    >
                      Clear Filters
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between mb-3 text-sm opacity-60 flex-wrap gap-2">
                      <span>
                        Showing {submissionStartNumber} – {submissionEndNumber} of {filteredSubmissions.length}
                      </span>

                      <span>
                        {recentSubmissions.length} total submissions
                      </span>
                    </div>

                    <div className="overflow-x-auto problem-submissions-table-wrap">
                      <table className="table problem-submissions-table">
                        <thead>
                          <tr>
                            <th>Status</th>
                            <th>Lang</th>
                            <th>Cases</th>
                            <th>Runtime</th>
                            <th>Memory</th>
                            <th>Submitted</th>
                            <th></th>
                          </tr>
                        </thead>

                        <tbody>
                          {paginatedSubmissions.map((submission) => {
                            const status = formatSubmissionStatus(
                              submission.status
                            )
                            const passed = getSubmissionPassedCount(submission)
                            const total = getSubmissionTotalCount(submission)
                            const isViewing =
                              viewedSubmission?._id === submission._id &&
                              activeRightTab === 'submission'

                            return (
                              <tr
                                key={submission._id}
                                className={
                                  viewedSubmission?._id === submission._id
                                    ? 'submission-row-active'
                                    : ''
                                }
                              >
                                <td>
                                  <span className={`font-semibold submission-status-cell ${status.className}`}>
                                    {status.icon} {status.label}
                                  </span>
                                </td>

                                <td>
                                  {languageLabels[submission.language] ||
                                    submission.language ||
                                    '-'}
                                </td>

                                <td className="whitespace-nowrap">
                                  {passed !== null && total !== null
                                    ? `${passed}/${total}`
                                    : '-'}
                                </td>

                                <td className="whitespace-nowrap">
                                  {submission.runtime !== undefined &&
                                    submission.runtime !== null
                                    ? `${submission.runtime} ms`
                                    : '-'}
                                </td>

                                <td className="whitespace-nowrap">
                                  {submission.memory !== undefined &&
                                    submission.memory !== null
                                    ? `${submission.memory} KB`
                                    : '-'}
                                </td>

                                <td className="submission-date-cell text-sm">
                                  {formatSubmissionDate(submission.createdAt)}
                                </td>

                                <td>
                                  <button
                                    type="button"
                                    className={`btn btn-xs ${isViewing ? 'btn-primary' : 'btn-outline'}`}
                                    onClick={() => openSubmissionTab(submission)}
                                  >
                                    View
                                  </button>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>

                    {submissionTotalPages > 1 && (
                      <div className="flex items-center justify-between mt-5 gap-3 flex-wrap">
                        <button
                          className="btn btn-sm btn-outline"
                          disabled={safeSubmissionPage <= 1}
                          onClick={() =>
                            setSubmissionPage((page) => Math.max(1, page - 1))
                          }
                        >
                          ← Previous
                        </button>

                        <div className="flex items-center gap-2 flex-wrap justify-center">
                          {Array.from(
                            { length: submissionTotalPages },
                            (_, index) => (
                              <button
                                key={index}
                                className={`btn btn-sm ${safeSubmissionPage === index + 1
                                    ? 'btn-primary'
                                    : 'btn-outline'
                                  }`}
                                onClick={() => setSubmissionPage(index + 1)}
                              >
                                {index + 1}
                              </button>
                            )
                          )}
                        </div>

                        <button
                          className="btn btn-sm btn-outline"
                          disabled={safeSubmissionPage >= submissionTotalPages}
                          onClick={() =>
                            setSubmissionPage((page) =>
                              Math.min(submissionTotalPages, page + 1)
                            )
                          }
                        >
                          Next →
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* =================================================
                DISCUSSION TAB
            ================================================= */}

            {problemTab === 'discussion' && (
              <div>
                <div className="flex items-center justify-between gap-4 mb-5">
                  <div>
                    <h2 className="text-xl font-semibold">
                      💬 Discussion
                    </h2>

                    <p className="text-sm opacity-60 mt-1">
                      Ask questions, share approaches, and discuss this problem.
                    </p>
                  </div>

                  <div className="badge badge-primary">
                    {discussions.length}
                  </div>
                </div>

                {currentUser?.isGuest ? (
                  <div className="bg-base-200 rounded-lg p-4 border border-base-300 flex items-center justify-between gap-3 flex-wrap">
                    <div className="text-sm text-base-content/80">
                      Guest accounts have read-only access to discussions. Create a free account to ask questions or share your approach.
                    </div>
                    <Link to="/register" className="btn btn-sm btn-primary">
                      Create Account
                    </Link>
                  </div>
                ) : (
                  <div className="bg-base-200 rounded-lg p-4">
                    <textarea
                      className="textarea textarea-bordered w-full min-h-32"
                      placeholder="Ask a question or share your approach..."
                      value={discussionContent}
                      onChange={(e) => {
                        setDiscussionContent(e.target.value)

                        if (discussionError) {
                          setDiscussionError('')
                        }
                      }}
                      maxLength={2000}
                      disabled={discussionPosting}
                    />

                    <div className="flex items-center justify-between gap-3 mt-3 flex-wrap">
                      <span className="text-xs opacity-50">
                        {discussionContent.length}/2000
                      </span>

                      <button
                        className="btn btn-primary"
                        onClick={createDiscussion}
                        disabled={discussionPosting || !discussionContent.trim()}
                      >
                        {discussionPosting ? 'Posting...' : '💬 Post Discussion'}
                      </button>
                    </div>

                    {discussionError && (
                      <div className="text-error text-sm mt-3">
                        {discussionError}
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-6">
                  {discussionLoading ? (
                    <div className="text-center py-8 opacity-60">
                      Loading discussions...
                    </div>
                  ) : discussions.length === 0 ? (
                    <div className="text-center py-10">
                      <div className="text-4xl mb-3">
                        💬
                      </div>

                      <p className="font-semibold">
                        No discussions yet
                      </p>

                      <p className="text-sm opacity-60 mt-1">
                        Be the first person to start a discussion.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {discussions.map((discussion) => {
                        const author =
                          discussion.userId ||
                          discussion.user ||
                          discussion.author

                        const authorName = author
                          ? `${author.firstName || ''} ${author.lastName || ''}`.trim()
                          : 'User'

                        const createdAt = discussion.createdAt
                          ? formatSubmissionDate(discussion.createdAt)
                          : ''

                        return (
                          <div
                            key={discussion._id}
                            className="border border-base-300 rounded-lg p-4"
                          >
                            <div className="flex items-center justify-between gap-3 mb-3">
                              <div className="flex items-center gap-3">
                                <div className="avatar placeholder">
                                  <div className="bg-primary text-primary-content rounded-full w-9">
                                    <span>
                                      {authorName.charAt(0).toUpperCase()}
                                    </span>
                                  </div>
                                </div>

                                <div>
                                  <div className="font-semibold">
                                    {authorName}
                                  </div>

                                  {createdAt && (
                                    <div className="text-xs opacity-50">
                                      {createdAt}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="text-base-content/90 whitespace-pre-wrap leading-relaxed">
                              {discussion.content}
                            </div>

                            <div className="flex items-center justify-between gap-4 mt-4">
                              <button
                                className="btn btn-xs btn-ghost"
                                type="button"
                                onClick={() => toggleDiscussionComments(discussion._id)}
                              >
                                💬{' '}
                                {discussion.commentsCount ??
                                  (commentsByDiscussion[discussion._id]?.length || 0)}{' '}
                                {expandedDiscussionId === discussion._id ? 'Hide Comments' : 'Comments'}
                              </button>

                              {currentUser &&
                                ((author?._id || author)?.toString() === currentUser._id?.toString() ||
                                  currentUser.role === 'admin') && (
                                  <button
                                    className="btn btn-xs btn-ghost text-error"
                                    type="button"
                                    onClick={() => deleteDiscussion(discussion._id)}
                                  >
                                    Delete
                                  </button>
                                )}
                            </div>

                            {expandedDiscussionId === discussion._id && (
                              <div className="mt-4 pt-3 border-t border-base-300 space-y-3">
                                {commentsLoadingId === discussion._id ? (
                                  <div className="text-xs opacity-60">Loading comments...</div>
                                ) : (
                                  <>
                                    {(commentsByDiscussion[discussion._id] || []).length === 0 ? (
                                      <div className="text-xs opacity-60">No comments yet.</div>
                                    ) : (
                                      <div className="space-y-2">
                                        {(commentsByDiscussion[discussion._id] || []).map((comment) => {
                                          const commentAuthor = comment.userId
                                          const commentAuthorName = commentAuthor
                                            ? `${commentAuthor.firstName || ''} ${commentAuthor.lastName || ''}`.trim()
                                            : 'User'
                                          const canDeleteComment =
                                            currentUser &&
                                            ((commentAuthor?._id || commentAuthor)?.toString() ===
                                              currentUser._id?.toString() ||
                                              currentUser.role === 'admin')

                                          return (
                                            <div
                                              key={comment._id}
                                              className="bg-base-200 rounded p-3 text-sm"
                                            >
                                              <div className="flex items-center justify-between gap-2 mb-1">
                                                <span className="font-semibold text-xs">
                                                  {commentAuthorName}
                                                </span>
                                                <div className="flex items-center gap-2">
                                                  {comment.createdAt && (
                                                    <span className="text-xs opacity-50">
                                                      {formatSubmissionDate(comment.createdAt)}
                                                    </span>
                                                  )}
                                                  {canDeleteComment && (
                                                    <button
                                                      type="button"
                                                      className="btn btn-xs btn-ghost text-error"
                                                      onClick={() =>
                                                        deleteComment(discussion._id, comment._id)
                                                      }
                                                    >
                                                      Delete
                                                    </button>
                                                  )}
                                                </div>
                                              </div>
                                              <p className="whitespace-pre-wrap">{comment.content}</p>
                                            </div>
                                          )
                                        })}
                                      </div>
                                    )}

                                    {currentUser?.isGuest ? (
                                      <div className="mt-2 text-xs text-base-content/60">
                                        Read-only in guest mode —{' '}
                                        <Link to="/register" className="link link-primary">
                                          create an account
                                        </Link>{' '}
                                        to post replies.
                                      </div>
                                    ) : (
                                      <div className="flex gap-2 mt-2">
                                        <input
                                          type="text"
                                          className="input input-bordered input-sm flex-1"
                                          placeholder="Write a comment..."
                                          maxLength={1000}
                                          value={commentInputs[discussion._id] || ''}
                                          onChange={(e) =>
                                            setCommentInputs((prev) => ({
                                              ...prev,
                                              [discussion._id]: e.target.value
                                            }))
                                          }
                                          disabled={commentPostingId === discussion._id}
                                        />
                                        <button
                                          type="button"
                                          className="btn btn-sm btn-primary"
                                          disabled={
                                            commentPostingId === discussion._id ||
                                            !(commentInputs[discussion._id] || '').trim()
                                          }
                                          onClick={() => createComment(discussion._id)}
                                        >
                                          {commentPostingId === discussion._id ? 'Posting...' : 'Reply'}
                                        </button>
                                      </div>
                                    )}

                                    {commentErrorById[discussion._id] && (
                                      <div className="text-error text-xs">
                                        {commentErrorById[discussion._id]}
                                      </div>
                                    )}
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

          </div>

        </div>

        {/* HORIZONTAL SPLIT RESIZER */}

        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize problem description and code panels"
          tabIndex={0}
          title="Drag to resize panels (double-click to reset)"
          className={`problem-split-resizer ${isResizingSplit ? 'is-active' : ''}`}
          onPointerDown={handleSplitResizeStart}
          onDoubleClick={handleSplitResizeDoubleClick}
          onKeyDown={handleSplitResizeKeyDown}
        >
          <span className="problem-split-resizer-bar" />
        </div>

        {/* ===================================================
            RIGHT PANEL - EDITOR + COLLAPSIBLE RESULT CONSOLE
        =================================================== */}

        <div
          ref={editorPanelRef}
          className={`card bg-base-100 shadow-xl problem-right-card ${isFullscreen
              ? 'bg-base-100 w-screen h-screen overflow-hidden rounded-none'
              : ''
            }`}
        >

          <div className="p-6 problem-right-body">

            {/* COMPACT SINGLE-ROW EDITOR TOOLBAR */}

            <div className="problem-editor-toolbar">

              <div className="problem-editor-toolbar-left">

                <div className="problem-right-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeRightTab === 'code'}
                    className={`problem-right-tab ${activeRightTab === 'code' ? 'active' : ''}`}
                    onClick={() => setActiveRightTab('code')}
                  >
                    Code
                  </button>

                  {viewedSubmission && viewedStatus && (
                    <div
                      className={`problem-right-tab problem-right-tab-submission status-${viewedStatus.key} ${activeRightTab === 'submission' ? 'active' : ''}`}
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeRightTab === 'submission'}
                        className="problem-right-tab-select"
                        onClick={() => setActiveRightTab('submission')}
                        title={viewedStatus.label}
                      >
                        <span className={viewedStatus.className}>
                          {viewedStatus.icon} {viewedStatus.label}
                        </span>
                      </button>

                      <button
                        type="button"
                        className="problem-right-tab-close"
                        onClick={closeSubmissionTab}
                        aria-label="Close submission tab"
                        title="Close submission tab"
                      >
                        ×
                      </button>
                    </div>
                  )}
                </div>

                {activeRightTab === 'code' && (
                  <>
                    <div className="text-xs problem-save-badge">
                      {codeSaved ? (
                        <span className="text-success">✓ Saved</span>
                      ) : (
                        <span className="text-warning">● Saving...</span>
                      )}
                    </div>

                    {/* COMPACT LANGUAGE DROPDOWN */}

                    <div className="relative" ref={languageMenuRef}>
                      <button
                        type="button"
                        className="problem-lang-btn"
                        onClick={() => setLanguageOpen((prev) => !prev)}
                        disabled={isExecuting}
                        aria-haspopup="listbox"
                        aria-expanded={languageOpen}
                      >
                        <span>{languageLabels[language]}</span>
                        <span className={`problem-lang-caret ${languageOpen ? 'open' : ''}`}>
                          ▾
                        </span>
                      </button>

                      {languageOpen && (
                        <div
                          role="listbox"
                          aria-label="Select programming language"
                          className="problem-lang-menu"
                        >
                          {[
                            ['c++', 'C++'],
                            ['java', 'Java'],
                            ['javascript', 'JavaScript']
                          ].map(([value, label]) => (
                            <button
                              key={value}
                              type="button"
                              role="option"
                              aria-selected={language === value}
                              className={`problem-lang-option ${language === value ? 'active' : ''}`}
                              onClick={() => {
                                handleLanguageChange(value)
                                setLanguageOpen(false)
                              }}
                            >
                              <span className="problem-lang-check">
                                {language === value ? '✓' : ''}
                              </span>
                              <span>{label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}

              </div>

              <div className="problem-editor-toolbar-right">

                {activeRightTab === 'code' && (
                  <>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={runCode}
                      disabled={isExecuting}
                      title="Run visible test cases (Ctrl + Enter)"
                    >
                      {runLoading ? '⟳ Running...' : '▷ Run Code'}
                    </button>

                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={submitCode}
                      disabled={isExecuting}
                      title="Submit solution (Ctrl + Shift + Enter)"
                    >
                      {submitLoading ? '⟳ Submitting...' : 'Submit'}
                    </button>

                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={resetCode}
                      disabled={isExecuting}
                      title="Reset code to starter template"
                    >
                      ↻ Reset
                    </button>

                    {/* SETTINGS */}

                    <div className="relative">

                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => setShowSettings((prev) => !prev)}
                        title="Editor settings"
                      >
                        ⚙
                      </button>

                      {showSettings && (

                        <div className="absolute right-0 top-10 z-50 w-72 p-4 rounded-lg bg-base-100 border border-base-300 shadow-xl">

                          <div className="font-semibold mb-3">
                            Editor Settings
                          </div>

                          <label className="flex items-center justify-between gap-3 mb-3">

                            <span className="text-sm">
                              Font size
                            </span>

                            <select
                              className="select select-bordered select-sm"
                              value={fontSize}
                              onChange={(e) => setFontSize(Number(e.target.value))}
                            >
                              <option value="14">14</option>
                              <option value="16">16</option>
                              <option value="18">18</option>
                              <option value="20">20</option>
                              <option value="22">22</option>
                            </select>

                          </label>

                          <label className="flex items-center justify-between gap-3 mb-3">

                            <span className="text-sm">
                              Word wrap
                            </span>

                            <select
                              className="select select-bordered select-sm"
                              value={wordWrap}
                              onChange={(e) => setWordWrap(e.target.value)}
                            >
                              <option value="off">Off</option>
                              <option value="on">On</option>
                            </select>

                          </label>

                          <label className="flex items-center justify-between gap-3">

                            <span className="text-sm">
                              Minimap
                            </span>

                            <input
                              type="checkbox"
                              className="toggle toggle-primary"
                              checked={editorMinimap}
                              onChange={(e) => setEditorMinimap(e.target.checked)}
                            />

                          </label>

                        </div>
                      )}

                    </div>
                  </>
                )}

                {/* FULLSCREEN */}

                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  onClick={toggleFullscreen}
                  title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen editor'}
                >
                  {isFullscreen ? '⛶ Exit' : '⛶'}
                </button>

              </div>

            </div>

            <div
              ref={codePaneRef}
              className={`problem-code-pane ${activeRightTab === 'code' ? '' : 'is-hidden'} ${isResizingResult ? 'is-resizing' : ''}`}
            >
            {/* RESTORED DRAFT NOTICE */}

            {restoredDraft && (

              <div className="problem-draft-banner">

                <div className="problem-draft-text">
                  <strong>Saved draft found</strong>
                  <span>
                    Your previous {languageLabels[language]} code has been restored.
                  </span>
                </div>

                <button
                  type="button"
                  className="problem-draft-dismiss"
                  onClick={() => setRestoredDraft(false)}
                >
                  Dismiss
                </button>

              </div>
            )}

            {/* =================================================
                MONACO EDITOR
            ================================================= */}

            <div className="relative z-0 rounded-lg overflow-hidden border border-base-300 problem-editor-frame">



              <Editor
                height="100%"

                /*
                  NEXUS custom Monaco theme
                */
                theme="nexus-dark"

                language={
                  language === 'c++'
                    ? 'cpp'
                    : language === 'java'
                      ? 'java'
                      : 'javascript'
                }

                value={code}

                beforeMount={
                  handleEditorWillMount
                }

                /*
                  IMPORTANT:
                  Explicitly apply our theme
                  after Monaco mounts.
                */
                onMount={(editor, monaco) => {
                  editorRef.current = editor

                  monaco.editor.setTheme(
                    'nexus-dark'
                  )
                }}

                onChange={
                  handleCodeChange
                }

                options={{
                  /* Minimap */
                  minimap: {
                    enabled:
                      editorMinimap
                  },

                  /* Font */
                  fontSize,

                  /* Word wrap */
                  wordWrap,

                  /* Layout */
                  automaticLayout: true,

                  scrollBeyondLastLine: false,

                  /* Editor padding */
                  padding: {
                    top: 14,
                    bottom: 14
                  },

                  /* Autocomplete */
                  suggestOnTriggerCharacters:
                    true,

                  /* Indentation */
                  tabSize: 4,

                  insertSpaces: true,

                  /* NEXUS editor feel */
                  smoothScrolling: true,

                  cursorBlinking:
                    'smooth',

                  cursorSmoothCaretAnimation:
                    'on',

                  renderLineHighlight:
                    'all',

                  renderWhitespace:
                    'selection',

                  roundedSelection:
                    true,

                  /* Scrollbars */
                  scrollbar: {
                    verticalScrollbarSize: 10,
                    horizontalScrollbarSize: 10,
                    useShadows: false
                  }
                }}
              />

            </div>



            {/* =================================================
                COLLAPSIBLE RESULT CONSOLE
            ================================================= */}

            {(result || (resultOpen && isExecuting)) && (
              <>
                {resultOpen && (
                  <div
                    role="separator"
                    aria-orientation="horizontal"
                    aria-label="Resize code result panel"
                    tabIndex={0}
                    title="Drag to resize result panel (double-click to toggle size)"
                    className={`problem-result-resizer ${isResizingResult ? 'is-active' : ''}`}
                    onPointerDown={handleResultResizeStart}
                    onDoubleClick={handleResultResizeDoubleClick}
                    onKeyDown={handleResultResizeKeyDown}
                  >
                    <span className="problem-result-resizer-bar" />
                  </div>
                )}

                <div
                  ref={resultDrawerRef}
                  style={
                    resultOpen && resultHeight !== null
                      ? { '--result-drawer-height': `${resultHeight}px` }
                      : undefined
                  }
                  className={`border border-base-300 rounded-lg overflow-hidden problem-result-drawer ${resultOpen ? 'is-open' : 'is-collapsed'} ${resultOpen && resultHeight !== null ? 'is-resized' : ''}`}
                >

                {/* CONSOLE HEADER BAR */}

                <div className="problem-result-bar">

                  <button
                    type="button"
                    className="problem-result-toggle"
                    onClick={() => setResultOpen((prev) => !prev)}
                  >
                    <span className="font-semibold">
                      {resultType === 'run'
                        ? 'Run Code Result'
                        : resultType === 'custom'
                          ? 'Custom Test Result'
                          : 'Submission Result'}
                    </span>

                    {isExecuting ? (
                      <span className="text-xs text-warning font-medium">
                        ⟳ Executing...
                      </span>
                    ) : result && (
                      <span className={`text-xs font-semibold ${statusInfo.className}`}>
                        {statusInfo.icon} {statusInfo.label}
                      </span>
                    )}
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost"
                      onClick={() => setResultOpen((prev) => !prev)}
                      title={resultOpen ? 'Collapse console' : 'Expand console'}
                    >
                      {resultOpen ? '▼' : '▲'}
                    </button>

                    {result && (
                      <button
                        type="button"
                        className="btn btn-xs btn-ghost"
                        onClick={clearResult}
                        title="Clear result"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                </div>

                {resultOpen && (
                  <div className="problem-result-body">

                {isExecuting && !result ? (
                  <div className="p-4 text-sm opacity-70">
                    Running your code...
                  </div>
                ) : result && (
                  <>
                {/* RESULT SUMMARY */}

                <div className="problem-result-summary">
                  <div className="problem-result-summary-row">
                    <div className={`problem-result-verdict ${statusInfo.className}`}>
                      <span>{statusInfo.icon}</span>
                      <span>{statusInfo.label}</span>
                    </div>

                    {(
                      resultTests.length > 0 ||
                      resultSubmission ||
                      resultType === 'custom'
                    ) && (
                      <div className="problem-result-metrics">
                        <span className="problem-result-metric">
                          <span className="metric-label">Cases</span>
                          <strong>
                            {totalCount > 0
                              ? `${passedCount} / ${totalCount}`
                              : '-'}
                          </strong>
                        </span>

                        <span className="problem-result-metric">
                          <span className="metric-label">Runtime</span>
                          <strong>{runtime} ms</strong>
                        </span>

                        <span className="problem-result-metric">
                          <span className="metric-label">Memory</span>
                          <strong>{memory} KB</strong>
                        </span>
                      </div>
                    )}

                    {resultType === 'submit' && resultSubmission?._id && (
                      <button
                        type="button"
                        className="btn btn-xs btn-primary problem-result-view-btn"
                        onClick={() => openSubmissionTab(resultSubmission)}
                      >
                        View Submission →
                      </button>
                    )}
                  </div>

                  {result.message && (
                    <pre className="bg-base-300 px-3 py-2 rounded-lg overflow-x-auto whitespace-pre-wrap text-sm text-error mt-2">
                      {String(result.message)}
                    </pre>
                  )}
                </div>

                {/* =================================================
                    CUSTOM RESULT
                ================================================= */}

                {resultType ===
                  'custom' && (

                    <div className="p-4 border-t border-base-300">

                      <h3 className="text-lg font-semibold mb-3">
                        Custom Test Result
                      </h3>

                      {result.output !==
                        undefined && (

                          <div className="mb-4">

                            <div className="opacity-60 mb-1">
                              Output
                            </div>

                            <pre className="bg-base-300 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap">
                              {String(
                                result.output
                              )}
                            </pre>

                          </div>
                        )}

                      {result.error && (

                        <div>

                          <div className="opacity-60 mb-1">
                            Error
                          </div>

                          <pre className="bg-base-300 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap text-error">
                            {String(
                              result.error
                            )}
                          </pre>

                        </div>
                      )}

                    </div>
                  )}

                {/* =================================================
                    TEST CASE RESULTS
                ================================================= */}

                {resultTests.length > 0 && activeResultTestCase && (
                  <div className="problem-result-cases">
                    <div className="problem-result-cases-header">
                      <div className="problem-result-case-tabs" role="tablist">
                        {resultTests.map((testCase, index) => {
                          const casePassed = testCase.status?.id === 3
                          const isActiveCase = index === safeSelectedResultCase

                          return (
                            <button
                              key={testCase.token || index}
                              type="button"
                              role="tab"
                              aria-selected={isActiveCase}
                              className={`problem-result-case-tab ${casePassed ? 'is-passed' : 'is-failed'} ${isActiveCase ? 'is-active' : ''}`}
                              onClick={() => setSelectedResultCase(index)}
                            >
                              <span className={casePassed ? 'text-success' : 'text-error'}>
                                {casePassed ? '✓' : '✗'}
                              </span>
                              <span>Test Case {index + 1}</span>
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    <div
                      className={`problem-result-case-card ${activeCasePassed ? 'is-passed' : 'is-failed'}`}
                    >
                      <div className="problem-result-case-top">
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="problem-result-case-title">
                            Test Case {safeSelectedResultCase + 1}
                          </span>

                          <span className="text-sm opacity-75">
                            Status: {activeResultTestCase.status?.description || 'Unknown'}
                          </span>
                        </div>

                        {activeCasePassed ? (
                          <span className="text-success font-semibold text-sm">
                            ✓ Passed
                          </span>
                        ) : (
                          <span className="text-error font-semibold text-sm">
                            ✗ Failed
                          </span>
                        )}
                      </div>

                      {activeVisibleTestCase && (
                        <div className="problem-result-io-block">
                          <div className="problem-result-io-label">Input</div>
                          <pre className="problem-result-io-pre">
                            {activeVisibleTestCase.input}
                          </pre>
                        </div>
                      )}

                      {activeResultTestCase.stdout !== undefined &&
                        activeResultTestCase.stdout !== null && (
                        <div className="problem-result-io-block">
                          <div className="problem-result-io-label">Your Output</div>
                          <pre className="problem-result-io-pre">
                            {activeResultTestCase.stdout !== ''
                              ? activeResultTestCase.stdout
                              : '(empty output)'}
                          </pre>
                        </div>
                      )}

                      {activeVisibleTestCase && (
                        <div className="problem-result-io-block">
                          <div className="problem-result-io-label">Expected Output</div>
                          <pre className="problem-result-io-pre">
                            {activeVisibleTestCase.output}
                          </pre>
                        </div>
                      )}

                      {activeCaseErrorText && (
                        <div className="problem-result-io-block">
                          <div className="problem-result-io-label text-error">Error</div>
                          <pre className="problem-result-io-pre text-error">
                            {activeCaseErrorText}
                          </pre>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* SUBMISSION ERROR */}

                {resultSubmission
                  ?.errorMessage && (

                    <div className="p-4 border-t border-base-300">

                      <div className="opacity-60 mb-2">
                        Error Details
                      </div>

                      <pre className="bg-base-300 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap text-error text-sm">
                        {
                          resultSubmission.errorMessage
                        }
                      </pre>

                    </div>
                  )}

                  </>
                )}

                  </div>
                )}

              </div>
              </>
            )}
            </div>

            {activeRightTab === 'submission' && viewedSubmission && viewedStatus && (
              <div className="problem-submission-view">
                <div className="problem-submission-header">
                  <div>
                    <div className={`text-xl font-bold ${viewedStatus.className}`}>
                      {viewedStatus.icon} {viewedStatus.label}
                    </div>
                    <div className="text-xs opacity-60 mt-1">
                      Submitted on {formatSubmissionDate(viewedSubmission.createdAt)}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {viewedStatus.key === 'pending' && (
                      <button
                        type="button"
                        className="btn btn-xs btn-outline"
                        onClick={() => openSubmissionTab(viewedSubmission, true)}
                        disabled={viewedSubmissionLoading}
                      >
                        {viewedSubmissionLoading ? 'Refreshing...' : '↻ Refresh'}
                      </button>
                    )}

                    <button
                      type="button"
                      className="btn btn-xs btn-outline"
                      onClick={closeSubmissionTab}
                    >
                      Close Tab
                    </button>
                  </div>
                </div>

                {viewedSubmissionError ? (
                  <div className="alert alert-error mt-4 flex items-center justify-between gap-3">
                    <span className="text-sm">{viewedSubmissionError}</span>
                    <button
                      type="button"
                      className="btn btn-xs btn-outline"
                      onClick={() => openSubmissionTab(viewedSubmission, true)}
                    >
                      Retry
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                      <div className="problem-submission-stat">
                        <div className="text-xs opacity-60">Runtime</div>
                        <div className="text-base font-bold mt-1">
                          {viewedSubmission.runtime !== undefined &&
                            viewedSubmission.runtime !== null
                            ? `${viewedSubmission.runtime} ms`
                            : '-'}
                        </div>
                      </div>

                      <div className="problem-submission-stat">
                        <div className="text-xs opacity-60">Memory</div>
                        <div className="text-base font-bold mt-1">
                          {viewedSubmission.memory !== undefined &&
                            viewedSubmission.memory !== null
                            ? `${viewedSubmission.memory} KB`
                            : '-'}
                        </div>
                      </div>

                      <div className="problem-submission-stat">
                        <div className="text-xs opacity-60">Test Cases</div>
                        <div className="text-base font-bold mt-1">
                          {viewedPassedCount !== null && viewedTotalCount !== null
                            ? `${viewedPassedCount} / ${viewedTotalCount}`
                            : '-'}
                        </div>
                      </div>

                      <div className="problem-submission-stat">
                        <div className="text-xs opacity-60">Language</div>
                        <div className="text-base font-bold mt-1">
                          {languageLabels[normalizeLanguageKey(viewedSubmission.language)] ||
                            viewedSubmission.language ||
                            '-'}
                        </div>
                      </div>
                    </div>

                    {viewedSubmissionLoading ? (
                      <div className="flex items-center justify-center py-12 gap-3 opacity-70">
                        <span className="loading loading-spinner loading-md"></span>
                        <span className="text-sm">Loading submission details...</span>
                      </div>
                    ) : (
                      <>
                        {viewedSubmission.errorMessage && (
                          <div className="mt-5">
                            <div className="text-sm font-semibold text-error mb-2">
                              Error Details
                            </div>
                            <pre className="bg-error/10 text-error border border-error/30 rounded-lg p-3 overflow-x-auto whitespace-pre-wrap text-sm">
                              {viewedSubmission.errorMessage}
                            </pre>
                          </div>
                        )}

                        <div className="mt-5">
                          <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                            <div className="text-sm font-semibold">
                              Submitted Code
                            </div>

                            {viewedSubmission.code && (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  className="btn btn-xs btn-outline"
                                  onClick={handleCopySubmissionCode}
                                >
                                  {submissionCodeCopied ? '✓ Copied' : 'Copy Code'}
                                </button>

                                <button
                                  type="button"
                                  className="btn btn-xs btn-primary"
                                  onClick={loadViewedCodeIntoEditor}
                                >
                                  Load into Editor
                                </button>
                              </div>
                            )}
                          </div>

                          {viewedSubmission.code ? (
                            <pre className="problem-submission-code">
                              <code>{viewedSubmission.code}</code>
                            </pre>
                          ) : (
                            <div className="bg-base-200 rounded-lg p-6 text-center text-sm opacity-60">
                              Submitted code is not available for this submission.
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            )}

          </div>

        </div>

      </div>

    </div>
  )
}

export default Problem