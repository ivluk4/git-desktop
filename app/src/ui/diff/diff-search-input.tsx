import * as React from 'react'
import classNames from 'classnames'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

interface IDiffSearchInputProps {
  /**
   * Called when the user indicated that they either want to initiate a search
   * or want to advance to the next hit (typically done by hitting `Enter` or
   * clicking the Previous / Next buttons).
   */
  readonly onSearch: (query: string, direction: 'next' | 'previous') => void

  /**
   * Called live whenever the search query text changes.
   */
  readonly onQueryChanged?: (query: string) => void

  /**
   * Called when the user indicates that they want to abort the search,
   * either by hitting `Escape` or clicking the close button.
   */
  readonly onClose: () => void

  /** Total number of matching results for the current query. */
  readonly matchCount?: number

  /** Zero-based index of the currently highlighted match. */
  readonly activeMatchIndex?: number

  /** Initial query value when restored across file or view changes. */
  readonly initialValue?: string

  /** Whether to focus and select the input when mounted. Defaults to true. */
  readonly autoFocus?: boolean
}

interface IDiffSearchInputState {
  readonly value: string
}

export class DiffSearchInput extends React.Component<
  IDiffSearchInputProps,
  IDiffSearchInputState
> {
  private inputRef = React.createRef<HTMLInputElement>()

  public constructor(props: IDiffSearchInputProps) {
    super(props)
    this.state = { value: props.initialValue ?? '' }
  }

  public componentDidMount() {
    if (this.props.autoFocus !== false) {
      this.focus()
    }
  }

  public focus() {
    const input = this.inputRef.current
    if (input !== null) {
      input.focus()
      input.select()
    }
  }

  public render() {
    const { matchCount, activeMatchIndex } = this.props
    const { value } = this.state
    const hasQuery = value.trim().length > 0
    const hasMatches = matchCount !== undefined && matchCount > 0

    let countLabel = ''
    if (hasQuery && matchCount !== undefined) {
      countLabel =
        matchCount === 0
          ? 'No results'
          : `${activeMatchIndex !== undefined ? activeMatchIndex + 1 : 0} / ${matchCount}`
    }

    return (
      <div className="diff-search">
        <input
          ref={this.inputRef}
          type="text"
          className="diff-search-input"
          placeholder="Search…"
          aria-label="Search in file"
          value={value}
          onChange={this.onChange}
          onKeyDown={this.onKeyDown}
        />
        {countLabel.length > 0 && (
          <span
            className={classNames('diff-search-count', {
              'no-results': matchCount === 0,
            })}
            aria-live="polite"
          >
            {countLabel}
          </span>
        )}
        <button
          type="button"
          className="diff-search-btn"
          aria-label="Previous match"
          disabled={!hasMatches}
          onClick={this.onPreviousClick}
        >
          <Octicon symbol={octicons.chevronUp} />
        </button>
        <button
          type="button"
          className="diff-search-btn"
          aria-label="Next match"
          disabled={!hasMatches}
          onClick={this.onNextClick}
        >
          <Octicon symbol={octicons.chevronDown} />
        </button>
        <button
          type="button"
          className="diff-search-btn"
          aria-label="Close search"
          onClick={this.props.onClose}
        >
          <Octicon symbol={octicons.x} />
        </button>
      </div>
    )
  }

  private onChange = (evt: React.ChangeEvent<HTMLInputElement>) => {
    const value = evt.currentTarget.value
    this.setState({ value })
    this.props.onQueryChanged?.(value)
  }

  private onPreviousClick = () => {
    this.props.onSearch(this.state.value, 'previous')
    this.inputRef.current?.focus()
  }

  private onNextClick = () => {
    this.props.onSearch(this.state.value, 'next')
    this.inputRef.current?.focus()
  }

  private onKeyDown = (evt: React.KeyboardEvent<HTMLInputElement>) => {
    if (evt.key === 'Escape' && !evt.defaultPrevented) {
      evt.preventDefault()
      evt.stopPropagation()
      this.props.onClose()
    } else if (evt.key === 'Enter' && !evt.defaultPrevented) {
      evt.preventDefault()
      this.props.onSearch(this.state.value, evt.shiftKey ? 'previous' : 'next')
    }
  }
}
