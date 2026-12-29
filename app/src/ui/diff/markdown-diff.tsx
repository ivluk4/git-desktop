import * as React from 'react'
import * as Path from 'path'
import { readFile } from 'fs/promises'
import DOMPurify from 'dompurify'
import { marked } from 'marked'
import memoizeOne from 'memoize-one'

import {
  AppFileStatusKind,
  CommittedFileChange,
  WorkingDirectoryFileChange,
} from '../../models/status'
import { shell } from '../../lib/app-shell'
import { highlight } from '../../lib/highlighter/worker'
import { ITokens } from '../../lib/highlighter/types'
import { IFileContents } from './syntax-highlighting'
import { DiffSearchInput } from './diff-search-input'
import {
  getDiffSearchState,
  setDiffSearchState,
} from './diff-search-state'

type ChangedFile = WorkingDirectoryFileChange | CommittedFileChange

const SearchHighlightClass = 'md-search-highlight'

function clearMarkdownHighlights(root: HTMLElement) {
  const marks = root.querySelectorAll(`mark.${SearchHighlightClass}`)
  for (const mark of Array.from(marks)) {
    const parent = mark.parentNode
    if (parent !== null) {
      parent.replaceChild(document.createTextNode(mark.textContent ?? ''), mark)
    }
  }
  if (marks.length > 0) {
    root.normalize()
  }
}

function applyMarkdownHighlights(
  root: HTMLElement,
  query: string
): HTMLElement[] {
  clearMarkdownHighlights(root)

  const trimmed = query.trim()
  if (trimmed.length === 0) {
    return []
  }

  const lowerQuery = trimmed.toLowerCase()
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null)
  const textNodes: Text[] = []

  let current = walker.nextNode()
  while (current !== null) {
    if (current instanceof Text && current.nodeValue && current.nodeValue.length > 0) {
      textNodes.push(current)
    }
    current = walker.nextNode()
  }

  const marks: HTMLElement[] = []

  for (const node of textNodes) {
    const text = node.nodeValue ?? ''
    const lowerText = text.toLowerCase()
    let matchIndex = lowerText.indexOf(lowerQuery)
    if (matchIndex === -1) {
      continue
    }

    const frag = document.createDocumentFragment()
    let lastIndex = 0

    while (matchIndex !== -1) {
      if (matchIndex > lastIndex) {
        frag.appendChild(
          document.createTextNode(text.slice(lastIndex, matchIndex))
        )
      }

      const mark = document.createElement('mark')
      mark.className = SearchHighlightClass
      mark.textContent = text.slice(matchIndex, matchIndex + trimmed.length)
      frag.appendChild(mark)
      marks.push(mark)

      lastIndex = matchIndex + trimmed.length
      matchIndex = lowerText.indexOf(lowerQuery, lastIndex)
    }

    if (lastIndex < text.length) {
      frag.appendChild(document.createTextNode(text.slice(lastIndex)))
    }

    node.parentNode?.replaceChild(frag, node)
  }

  return marks
}

export type MarkdownViewMode = 'diff' | 'preview'

const LanguageExtensionAliases: Record<string, string> = {
  bash: 'sh',
  zsh: 'sh',
  shell: 'sh',
  console: 'sh',
  python: 'py',
  typescript: 'ts',
  javascript: 'js',
  rust: 'rs',
  golang: 'go',
  yml: 'yaml',
  dockerfile: 'dockerfile',
  markdown: 'md',
}

function resolveExtensionForLanguage(lang: string): string {
  const lower = lang.toLowerCase()
  return LanguageExtensionAliases[lower] ?? lower
}

function renderHighlightedLine(
  lineText: string,
  lineTokens: { readonly [offset: number]: { readonly length: number; readonly token: string } } | undefined
): DocumentFragment {
  const frag = document.createDocumentFragment()
  if (lineTokens === undefined) {
    frag.appendChild(document.createTextNode(lineText))
    return frag
  }

  const offsets = Object.keys(lineTokens)
    .map(Number)
    .sort((a, b) => a - b)

  let cursor = 0
  for (const offset of offsets) {
    if (offset > cursor) {
      frag.appendChild(document.createTextNode(lineText.slice(cursor, offset)))
    }
    const { length, token } = lineTokens[offset]
    const span = document.createElement('span')
    span.className = token
    span.textContent = lineText.slice(offset, offset + length)
    frag.appendChild(span)
    cursor = Math.max(cursor, offset + length)
  }

  if (cursor < lineText.length) {
    frag.appendChild(document.createTextNode(lineText.slice(cursor)))
  }

  return frag
}

const ImageMimeTypes: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.bmp': 'image/bmp',
  '.avif': 'image/avif',
}

/**
 * Resolve a Markdown relative image src against the repository root and
 * markdown file path, returning null for remote URLs or paths escaping the repo.
 */
export function resolveMarkdownImagePath(
  rawSrc: string,
  repositoryPath: string,
  markdownFilePath: string
): string | null {
  const trimmed = rawSrc.trim()
  if (
    trimmed.length === 0 ||
    /^(https?:|data:|blob:|mailto:|#|\/\/)/i.test(trimmed)
  ) {
    return null
  }

  const withoutQuery = trimmed.split(/[?#]/, 1)[0]
  if (withoutQuery.length === 0) {
    return null
  }

  let decoded: string
  try {
    decoded = decodeURIComponent(withoutQuery)
  } catch {
    decoded = withoutQuery
  }

  const repoRoot = Path.resolve(repositoryPath)
  const mdDir = Path.dirname(Path.resolve(repoRoot, markdownFilePath))
  const candidate = decoded.startsWith('/')
    ? Path.resolve(repoRoot, decoded.slice(1))
    : Path.resolve(mdDir, decoded)

  if (candidate !== repoRoot && !candidate.startsWith(repoRoot + Path.sep)) {
    return null
  }

  return candidate
}

/** Returns whether the given file path is a Markdown file. */
export function isMarkdownFile(path: string): boolean {
  const lower = path.toLowerCase()
  return lower.endsWith('.md') || lower.endsWith('.markdown')
}

const renderMarkdownToHtml = memoizeOne((markdown: string): string => {
  const parsed = marked(markdown, {
    gfm: true,
    breaks: false,
  })
  return DOMPurify.sanitize(parsed)
})

interface IMarkdownDiffProps {
  readonly file: ChangedFile
  readonly fileContents: IFileContents | null
  readonly repositoryPath?: string
}

interface IMarkdownDiffState {
  readonly isSearching: boolean
  readonly searchQuery: string
  readonly matchCount: number
  readonly activeMatchIndex: number
}

/** Renders a preview of a Markdown file's contents. */
export class MarkdownDiff extends React.PureComponent<
  IMarkdownDiffProps,
  IMarkdownDiffState
> {
  private containerRef = React.createRef<HTMLDivElement>()
  private contentRef = React.createRef<HTMLDivElement>()
  private searchInputRef = React.createRef<DiffSearchInput>()
  private isUnmounted = false
  private objectUrls: string[] = []
  private searchMarks: HTMLElement[] = []
  private autoFocusSearch = true

  public constructor(props: IMarkdownDiffProps) {
    super(props)
    const savedSearch = getDiffSearchState()
    this.autoFocusSearch = false
    this.state = {
      isSearching: savedSearch.isSearching,
      searchQuery: savedSearch.query,
      matchCount: 0,
      activeMatchIndex: 0,
    }
  }

  public componentDidMount() {
    this.containerRef.current?.addEventListener('click', this.onClick)
    window.addEventListener('keydown', this.onWindowKeyDown)
    document.addEventListener('find-text', this.showSearch)
    this.highlightCodeBlocks()
    this.resolveLocalImages()
    if (this.state.isSearching && this.state.searchQuery.trim().length > 0) {
      this.runSearch(this.state.searchQuery, 0)
    }
  }

  public componentDidUpdate(prevProps: IMarkdownDiffProps) {
    const contentChanged =
      prevProps.file.path !== this.props.file.path ||
      prevProps.fileContents !== this.props.fileContents

    if (contentChanged) {
      this.highlightCodeBlocks()
      this.resolveLocalImages()
      if (this.state.isSearching && this.state.searchQuery.trim().length > 0) {
        this.runSearch(this.state.searchQuery, 0)
      }
    }
  }

  public componentWillUnmount() {
    this.isUnmounted = true
    this.containerRef.current?.removeEventListener('click', this.onClick)
    window.removeEventListener('keydown', this.onWindowKeyDown)
    document.removeEventListener('find-text', this.showSearch)
    this.revokeObjectUrls()
  }

  private onWindowKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented) {
      return
    }

    const isCmdOrCtrl = __DARWIN__
      ? event.metaKey && !event.ctrlKey
      : event.ctrlKey

    if (
      isCmdOrCtrl &&
      !event.shiftKey &&
      !event.altKey &&
      event.key.toLowerCase() === 'f'
    ) {
      event.preventDefault()
      this.showSearch()
    }
  }

  private showSearch = () => {
    if (!this.state.isSearching) {
      this.autoFocusSearch = true
      setDiffSearchState({ isSearching: true, query: '' })
      this.setState({
        isSearching: true,
        searchQuery: '',
        matchCount: 0,
        activeMatchIndex: 0,
      })
    } else {
      this.searchInputRef.current?.focus()
    }
  }

  private onSearchQueryChanged = (searchQuery: string) => {
    setDiffSearchState({ isSearching: true, query: searchQuery })
    this.runSearch(searchQuery, 0)
  }

  private onSearch = (searchQuery: string, direction: 'next' | 'previous') => {
    setDiffSearchState({ isSearching: true, query: searchQuery })
    if (searchQuery !== this.state.searchQuery) {
      this.runSearch(searchQuery, 0)
      return
    }

    const count = this.searchMarks.length
    if (count === 0) {
      return
    }

    const delta = direction === 'next' ? 1 : -1
    const nextIndex = (this.state.activeMatchIndex + delta + count) % count
    this.selectMatch(nextIndex)
  }

  private onSearchClose = () => {
    setDiffSearchState({ isSearching: false, query: '' })
    const contentEl = this.contentRef.current
    if (contentEl !== null) {
      clearMarkdownHighlights(contentEl)
    }
    this.searchMarks = []
    this.setState({
      isSearching: false,
      searchQuery: '',
      matchCount: 0,
      activeMatchIndex: 0,
    })
  }

  private runSearch(searchQuery: string, targetIndex: number) {
    const contentEl = this.contentRef.current
    if (contentEl === null) {
      this.searchMarks = []
      this.setState({ searchQuery, matchCount: 0, activeMatchIndex: 0 })
      return
    }

    this.searchMarks = applyMarkdownHighlights(contentEl, searchQuery)
    const matchCount = this.searchMarks.length
    const activeMatchIndex =
      matchCount > 0 ? Math.min(targetIndex, matchCount - 1) : 0

    if (matchCount > 0) {
      const active = this.searchMarks[activeMatchIndex]
      active.classList.add('active')
      active.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }

    this.setState({ searchQuery, matchCount, activeMatchIndex })
  }

  private selectMatch(index: number) {
    const prev = this.searchMarks[this.state.activeMatchIndex]
    prev?.classList.remove('active')

    const next = this.searchMarks[index]
    if (next !== undefined) {
      next.classList.add('active')
      next.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }

    this.setState({ activeMatchIndex: index })
  }

  private revokeObjectUrls() {
    for (const url of this.objectUrls) {
      URL.revokeObjectURL(url)
    }
    this.objectUrls = []
  }

  private async resolveLocalImages() {
    const contentEl = this.contentRef.current
    const { repositoryPath, file } = this.props
    if (contentEl === null || repositoryPath === undefined) {
      return
    }

    const images = contentEl.querySelectorAll('img[src]')
    for (const img of Array.from(images)) {
      const rawSrc = img.getAttribute('src')
      if (rawSrc === null) {
        continue
      }

      const resolved = resolveMarkdownImagePath(
        rawSrc,
        repositoryPath,
        file.path
      )
      if (resolved === null) {
        continue
      }

      const ext = Path.extname(resolved).toLowerCase()
      const mime = ImageMimeTypes[ext]
      if (mime === undefined) {
        continue
      }

      try {
        const bytes = await readFile(resolved)
        if (this.isUnmounted || !img.isConnected) {
          return
        }
        const blob = new Blob([new Uint8Array(bytes)], { type: mime })
        const url = URL.createObjectURL(blob)
        this.objectUrls.push(url)
        img.setAttribute('src', url)
      } catch {
        // Leave missing/unreadable local images as-is
      }
    }
  }

  private async highlightCodeBlocks() {
    const contentEl = this.contentRef.current
    if (contentEl === null) {
      return
    }

    const codeElements = contentEl.querySelectorAll('pre > code')
    for (const codeEl of Array.from(codeElements)) {
      const langClass = Array.from(codeEl.classList).find(c =>
        c.startsWith('language-')
      )
      if (langClass === undefined) {
        continue
      }

      const rawLang = langClass.slice('language-'.length).trim()
      if (rawLang.length === 0) {
        continue
      }

      const text = codeEl.textContent ?? ''
      if (text.length === 0) {
        continue
      }

      const lines = text.split('\n')
      const ext = resolveExtensionForLanguage(rawLang)
      const lineIndices = lines.map((_, i) => i)

      let tokens: ITokens
      try {
        tokens = await highlight(
          lines,
          ext,
          `.${ext}`,
          4,
          lineIndices
        )
      } catch {
        continue
      }

      if (this.isUnmounted || !codeEl.isConnected) {
        return
      }

      if (Object.keys(tokens).length === 0) {
        continue
      }

      const frag = document.createDocumentFragment()
      for (let i = 0; i < lines.length; i++) {
        if (i > 0) {
          frag.appendChild(document.createTextNode('\n'))
        }
        frag.appendChild(renderHighlightedLine(lines[i], tokens[i]))
      }

      codeEl.textContent = ''
      codeEl.appendChild(frag)
    }

    if (this.state.isSearching && this.state.searchQuery.trim().length > 0) {
      this.runSearch(this.state.searchQuery, this.state.activeMatchIndex)
    }
  }

  private onClick = (event: MouseEvent) => {
    const target = event.target
    if (!(target instanceof Element)) {
      return
    }

    const anchor = target.closest('a')
    if (anchor === null) {
      return
    }

    event.preventDefault()

    const href = anchor.getAttribute('href')
    if (href === null) {
      return
    }

    if (href.startsWith('#')) {
      const id = href.slice(1)
      if (id.length > 0 && this.contentRef.current !== null) {
        const el = this.contentRef.current.querySelector(
          `[id="${CSS.escape(id)}"]`
        )
        el?.scrollIntoView({ behavior: 'smooth' })
      }
      return
    }

    if (/^https?:\/\//i.test(anchor.href)) {
      shell.openExternal(anchor.href)
    }
  }

  public render() {
    const { file, fileContents } = this.props

    if (fileContents === null) {
      return <div className="panel empty">Loading…</div>
    }

    const isDeleted = file.status.kind === AppFileStatusKind.Deleted
    const lines = isDeleted
      ? fileContents.oldContents
      : fileContents.newContents
    const markdown = lines.join('\n')

    if (markdown.trim().length === 0) {
      return <div className="panel empty">The file is empty</div>
    }

    const html = renderMarkdownToHtml(markdown)
    const { isSearching, searchQuery, matchCount, activeMatchIndex } =
      this.state

    return (
      <div className="markdown-diff-wrapper">
        {isSearching && (
          <DiffSearchInput
            ref={this.searchInputRef}
            onSearch={this.onSearch}
            onQueryChanged={this.onSearchQueryChanged}
            onClose={this.onSearchClose}
            initialValue={searchQuery}
            autoFocus={this.autoFocusSearch}
            matchCount={
              searchQuery.trim().length > 0 ? matchCount : undefined
            }
            activeMatchIndex={activeMatchIndex}
          />
        )}
        <div className="markdown-diff cm-s-default" ref={this.containerRef}>
          <div className="markdown-body">
            <div
              className="markdown-diff-content"
              ref={this.contentRef}
              dangerouslySetInnerHTML={{ __html: html }}
            />
          </div>
        </div>
      </div>
    )
  }
}
