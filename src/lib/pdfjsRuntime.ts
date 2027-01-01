import * as pdfjs from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

// Load this module only when the manuscript importer handles a PDF.
// Vite emits a hashed worker asset that also works on nested app routes.
pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

export { pdfjs }
