import * as React from 'react'
import classNames from 'classnames'

import { Dispatcher } from '../dispatcher'
import { Repository } from '../../models/repository'
import { IAheadBehind } from '../../models/branch'
import { TipState } from '../../models/tip'
import { Progress } from '../../models/progress'
import { ForcePushBranchState } from '../../lib/rebase'
import { Octicon, syncClockwise } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { forcePushIcon } from './push-pull-button'
import { TooltippedContent } from '../lib/tooltipped-content'
import { TooltipDirection } from '../lib/tooltip'
import { AriaLiveContainer } from '../accessibility/aria-live-container'
import { IMenuItem, showContextualMenu } from '../../lib/menu-item'

export interface IActionToolbarRepositoryProps {
  readonly repository: Repository
  readonly remoteName: string | null
  readonly aheadBehind: IAheadBehind | null
  readonly numTagsToPush: number
  readonly lastFetched: Date | null
  readonly networkActionInProgress: boolean
  readonly progress: Progress | null
  readonly tipState: TipState
  readonly pullWithRebase?: boolean
  readonly rebaseInProgress: boolean
  readonly forcePushBranchState: ForcePushBranchState
  readonly askForConfirmationOnForcePush: boolean
}

export interface IActionToolbarProps {
  readonly dispatcher: Dispatcher
  readonly repositoryProps: IActionToolbarRepositoryProps | null
}

interface IActionToolbarState {
  readonly focusedIndex: number
  readonly screenReaderMessage: string | null
  readonly activeNetworkKind: 'fetch' | 'pull' | 'push' | null
}

function formatBadgeCount(count: number): string {
  return count > 9999 ? '9999+' : `${count}`
}

export class ActionToolbar extends React.Component<
  IActionToolbarProps,
  IActionToolbarState
> {
  private toolbarRef = React.createRef<HTMLDivElement>()

  public constructor(props: IActionToolbarProps) {
    super(props)
    this.state = {
      focusedIndex: 0,
      screenReaderMessage: null,
      activeNetworkKind: null,
    }
  }

  public componentDidUpdate(prevProps: IActionToolbarProps) {
    const prevProgress = prevProps.repositoryProps?.progress ?? null
    const nextProgress = this.props.repositoryProps?.progress ?? null

    if (
      (nextProgress !== null && prevProgress === null) ||
      nextProgress?.title !== prevProgress?.title
    ) {
      if (nextProgress !== null) {
        const kind =
          nextProgress.kind === 'fetch' ||
          nextProgress.kind === 'pull' ||
          nextProgress.kind === 'push'
            ? nextProgress.kind
            : this.state.activeNetworkKind

        this.setState({
          activeNetworkKind: kind,
          screenReaderMessage: `${nextProgress.title} ${
            nextProgress.description ?? ''
          }`.trim(),
        })
      }
    } else if (nextProgress === null && prevProgress !== null) {
      const finishedKind = this.state.activeNetworkKind ?? 'Operation'
      this.setState({
        activeNetworkKind: null,
        screenReaderMessage: `${finishedKind} complete`,
      })
    }
  }

  private getButtonCount(): number {
    return 1
  }

  private onToolbarKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const count = this.getButtonCount()
    if (count <= 1) {
      return
    }

    let nextIndex: number | null = null
    if (event.key === 'ArrowRight') {
      nextIndex = (this.state.focusedIndex + 1) % count
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (this.state.focusedIndex - 1 + count) % count
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = count - 1
    }

    if (nextIndex !== null) {
      event.preventDefault()
      this.setState({ focusedIndex: nextIndex }, () => {
        const buttons =
          this.toolbarRef.current?.querySelectorAll<HTMLButtonElement>(
            'button.toolbar-action-btn'
          )
        buttons?.[nextIndex!]?.focus()
      })
    }
  }

  private onButtonFocus = (event: React.FocusEvent<HTMLButtonElement>) => {
    const rawIndex = event.currentTarget.getAttribute('data-action-index')
    if (rawIndex === null) {
      return
    }
    const index = Number.parseInt(rawIndex, 10)
    if (!Number.isNaN(index) && this.state.focusedIndex !== index) {
      this.setState({ focusedIndex: index })
    }
  }

  private onSyncClick = () => {
    const repoProps = this.props.repositoryProps
    if (!repoProps || !this.canPush(repoProps)) {
      return
    }

    const isUnpublished =
      repoProps.remoteName === null || repoProps.aheadBehind === null

    // Publishing a repository/branch has nothing to pull first.
    if (isUnpublished) {
      this.props.dispatcher.push(repoProps.repository)
      return
    }

    if (repoProps.forcePushBranchState === ForcePushBranchState.Recommended) {
      this.props.dispatcher.confirmOrForcePush(repoProps.repository)
      return
    }

    // Always fetch, pull (if behind), then push (if ahead).
    this.props.dispatcher.sync(repoProps.repository)
  }

  private getSyncTooltip(repoProps: IActionToolbarRepositoryProps): string {
    const kind = repoProps.progress?.kind
    if (kind === 'fetch' || kind === 'pull' || kind === 'push') {
      return repoProps.progress?.description || repoProps.progress?.title || ''
    }
    if (
      repoProps.remoteName === null ||
      repoProps.aheadBehind === null ||
      repoProps.tipState !== TipState.Valid ||
      repoProps.forcePushBranchState === ForcePushBranchState.Recommended
    ) {
      return this.getPushTooltip(repoProps)
    }
    const { ahead, behind } = repoProps.aheadBehind
    const parts: string[] = []
    if (behind > 0) {
      parts.push(`pull ${behind} incoming`)
    }
    const outgoing = ahead + repoProps.numTagsToPush
    if (outgoing > 0) {
      parts.push(`push ${outgoing} outgoing`)
    }
    const detail = parts.length > 0 ? `: ${parts.join(', ')}` : ''
    return `Sync with ${repoProps.remoteName}${detail}`
  }

  private onPushContextMenu = (event: React.MouseEvent<HTMLButtonElement>) => {
    const repoProps = this.props.repositoryProps
    if (
      !repoProps ||
      repoProps.remoteName === null ||
      repoProps.networkActionInProgress ||
      repoProps.forcePushBranchState === ForcePushBranchState.NotAvailable
    ) {
      return
    }

    event.preventDefault()
    const label = `Force push to ${repoProps.remoteName}${
      repoProps.askForConfirmationOnForcePush ? '…' : ''
    }`
    const items: ReadonlyArray<IMenuItem> = [
      {
        label,
        action: () => {
          this.props.dispatcher.confirmOrForcePush(repoProps.repository)
        },
      },
    ]
    showContextualMenu(items)
  }

  private canPush(repoProps: IActionToolbarRepositoryProps): boolean {
    if (
      repoProps.networkActionInProgress ||
      repoProps.progress !== null ||
      repoProps.rebaseInProgress
    ) {
      return false
    }

    if (repoProps.remoteName === null) {
      return repoProps.tipState !== TipState.Unknown
    }

    return repoProps.tipState === TipState.Valid
  }

  private getPushTooltip(repoProps: IActionToolbarRepositoryProps): string {
    if (repoProps.progress?.kind === 'push') {
      return repoProps.progress.description || repoProps.progress.title
    }
    if (repoProps.remoteName === null) {
      return 'Publish this repository'
    }
    if (repoProps.tipState === TipState.Unborn) {
      return 'Make an initial commit before publishing this branch'
    }
    if (repoProps.tipState === TipState.Detached) {
      return repoProps.rebaseInProgress
        ? 'Rebase in progress'
        : 'Cannot push detached HEAD'
    }
    if (repoProps.aheadBehind === null) {
      return `Publish current branch to ${repoProps.remoteName}`
    }
    if (repoProps.forcePushBranchState === ForcePushBranchState.Recommended) {
      return `Force push to ${repoProps.remoteName}`
    }
    const outgoing = repoProps.aheadBehind.ahead + repoProps.numTagsToPush
    if (outgoing > 0) {
      return `Push ${outgoing} outgoing ${
        outgoing === 1 ? 'item' : 'items'
      } to ${repoProps.remoteName}`
    }
    return `Push to ${repoProps.remoteName}`
  }

  private renderRepositoryActions(repoProps: IActionToolbarRepositoryProps) {
    const progressKind = repoProps.progress?.kind
    const isBusy =
      progressKind === 'fetch' ||
      progressKind === 'pull' ||
      progressKind === 'push'
    const syncEnabled = this.canPush(repoProps)

    const behindCount = repoProps.aheadBehind?.behind ?? 0
    const outgoingCount =
      (repoProps.aheadBehind?.ahead ?? 0) + repoProps.numTagsToPush
    const isUnpublished =
      repoProps.remoteName === null || repoProps.aheadBehind === null
    const isForcePushRecommended =
      !isUnpublished &&
      repoProps.forcePushBranchState === ForcePushBranchState.Recommended

    const syncIcon = isBusy
      ? syncClockwise
      : isUnpublished
      ? octicons.upload
      : isForcePushRecommended
      ? forcePushIcon
      : syncClockwise

    const syncIconClass = isBusy
      ? 'spin icon-cyan'
      : isForcePushRecommended
      ? 'icon-amber'
      : 'icon-cyan'

    const label = isUnpublished
      ? 'Publish'
      : isForcePushRecommended
      ? 'Force push'
      : 'Sync'

    return (
      <>
        <div
          className="action-bar-group"
          role="group"
          aria-label="Remote sync actions"
        >
          <TooltippedContent
            tooltip={this.getSyncTooltip(repoProps)}
            direction={TooltipDirection.SOUTH}
            tagName="div"
            className="action-btn-wrapper"
          >
            <button
              type="button"
              className={classNames('toolbar-action-btn', {
                'has-incoming': behindCount > 0,
                'has-outgoing': outgoingCount > 0 || isForcePushRecommended,
              })}
              data-action-index={0}
              tabIndex={0}
              aria-label={`${label} (${behindCount} incoming, ${outgoingCount} outgoing)`}
              aria-disabled={!syncEnabled}
              onFocus={this.onButtonFocus}
              onClick={this.onSyncClick}
              onContextMenu={this.onPushContextMenu}
            >
              <span className="action-icon-wrap">
                <Octicon symbol={syncIcon} className={syncIconClass} />
              </span>
              <span className="action-label">{label}</span>
              {behindCount > 0 && (
                <span className="action-badge badge-behind" aria-hidden={true}>
                  ↓{formatBadgeCount(behindCount)}
                </span>
              )}
              {outgoingCount > 0 && (
                <span className="action-badge badge-ahead" aria-hidden={true}>
                  ↑{formatBadgeCount(outgoingCount)}
                </span>
              )}
            </button>
          </TooltippedContent>
        </div>

        <span
          className="action-bar-divider"
          role="separator"
          aria-orientation="vertical"
        />
      </>
    )
  }

  public render() {
    const { repositoryProps } = this.props

    return (
      // eslint-disable-next-line jsx-a11y/interactive-supports-focus
      <div
        ref={this.toolbarRef}
        className="toolbar-action-bar"
        role="toolbar"
        aria-label="Repository actions"
        onKeyDown={this.onToolbarKeyDown}
      >
        {repositoryProps !== null &&
          this.renderRepositoryActions(repositoryProps)}

        <span className="sr-only" id="action-toolbar-live-status">
          <AriaLiveContainer message={this.state.screenReaderMessage} />
        </span>
      </div>
    )
  }
}
