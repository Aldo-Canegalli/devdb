export type FileCategory =
  | 'code'
  | 'markdown'
  | 'text'
  | 'image'
  | 'pdf'
  | 'document'
  | 'executable'
  | 'archive'
  | 'binary'

export {
  MAX_FILE_BYTES,
  INLINE_TEXT_LIMIT,
  getFileExtension,
  inferMimeType,
  classifyFile,
  isCodeFile,
  isExecutableFile,
  isTextLikeFile,
  getPlatformLabel,
  formatBytes,
  sanitizeRepoFilePath,
} from './file-types.mjs'
