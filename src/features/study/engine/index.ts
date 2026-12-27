export {
  RESEARCH_STUDIES,
  CURATED_CALM_NOTES,
  SAMPLE_STUDY_NOTES,
  SAMPLE_SLEEP_HISTORY,
  type ResearchTag,
  type ResearchStudy,
} from './notesData';
export {
  STOP_WORDS,
  normalizeQuizAnswer,
  checkQuizAnswer,
  extractAllQuizQuestions,
  pickRandomQuizQuestion,
} from './noteQuizEngine';
export { extractPdfText, type PdfPageText } from './pdfText';
export {
  makeSamplePdf,
  SAMPLE_PDF_NAME,
  makeSampleStatisticsPdf,
} from './samplePdf';
export {
  extractTextFromUploadedFile,
  computeRecommendedQuizCount,
  fetchAiQuestions,
  buildModuleQuestions,
  buildModuleQuestionsDetailed,
  type QuizBackend,
  type QuizGenerationResult,
} from './quizClient';
export {
  recordAnswer,
  questionWeight,
  type QuizStat,
} from './reviewScheduler';
export * from './pdfQuizOffline';
