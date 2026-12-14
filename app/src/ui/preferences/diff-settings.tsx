import * as React from 'react'
import { DialogContent } from '../dialog'
import { Row } from '../lib/row'
import { Select } from '../lib/select'
import { TextBox } from '../lib/text-box'
import { Button } from '../lib/button'
import { Checkbox, CheckboxValue } from '../lib/checkbox'
import { RadioButton } from '../lib/radio-button'
import {
  diffFontFamilyDefault,
  diffFontSizeDefault,
  previewFontFamilyDefault,
  previewFontSizeDefault,
  tabSizeDefault,
} from '../../lib/stores/app-store'

const DiffFontSizes: ReadonlyArray<number> = [
  9, 10, 11, 12, 13, 14, 15, 16, 18, 20,
]

const PreviewFontSizes: ReadonlyArray<number> = [
  11, 12, 13, 14, 15, 16, 18, 20, 22,
]

const AvailableTabSizes: ReadonlyArray<number> = [1, 2, 3, 4, 5, 6, 8, 10, 12]

interface IDiffSettingsProps {
  readonly selectedTabSize: number
  readonly onSelectedTabSizeChanged: (tabSize: number) => void
  readonly hideWhitespaceInDiff: boolean
  readonly onHideWhitespaceInDiffChanged: (hideWhitespaceInDiff: boolean) => void
  readonly showSideBySideDiff: boolean
  readonly onShowSideBySideDiffChanged: (showSideBySideDiff: boolean) => void
  readonly showDiffCheckMarks: boolean
  readonly onShowDiffCheckMarksChanged: (value: boolean) => void
  readonly diffFontFamily: string
  readonly onDiffFontFamilyChanged: (fontFamily: string) => void
  readonly diffFontSize: number
  readonly onDiffFontSizeChanged: (fontSize: number) => void
  readonly previewFontFamily: string
  readonly onPreviewFontFamilyChanged: (fontFamily: string) => void
  readonly previewFontSize: number
  readonly onPreviewFontSizeChanged: (fontSize: number) => void
}

export class DiffSettings extends React.Component<IDiffSettingsProps> {
  private onSelectedTabSizeChanged = (
    event: React.FormEvent<HTMLSelectElement>
  ) => {
    this.props.onSelectedTabSizeChanged(parseInt(event.currentTarget.value, 10))
  }

  private onHideWhitespaceChangesChanged = (
    event: React.FormEvent<HTMLInputElement>
  ) => {
    this.props.onHideWhitespaceInDiffChanged(event.currentTarget.checked)
  }

  private onUnifiedSelected = () => {
    this.props.onShowSideBySideDiffChanged(false)
  }

  private onSideBySideSelected = () => {
    this.props.onShowSideBySideDiffChanged(true)
  }

  private onShowDiffCheckMarksChanged = (
    event: React.FormEvent<HTMLInputElement>
  ) => {
    this.props.onShowDiffCheckMarksChanged(event.currentTarget.checked)
  }

  private onDiffFontSizeChanged = (
    event: React.FormEvent<HTMLSelectElement>
  ) => {
    this.props.onDiffFontSizeChanged(parseInt(event.currentTarget.value, 10))
  }

  private onPreviewFontSizeChanged = (
    event: React.FormEvent<HTMLSelectElement>
  ) => {
    this.props.onPreviewFontSizeChanged(parseInt(event.currentTarget.value, 10))
  }

  private onResetDefaults = () => {
    this.props.onDiffFontFamilyChanged(diffFontFamilyDefault)
    this.props.onDiffFontSizeChanged(diffFontSizeDefault)
    this.props.onPreviewFontFamilyChanged(previewFontFamilyDefault)
    this.props.onPreviewFontSizeChanged(previewFontSizeDefault)
  }

  public render() {
    const {
      selectedTabSize,
      hideWhitespaceInDiff,
      showSideBySideDiff,
      showDiffCheckMarks,
      diffFontFamily,
      diffFontSize,
      previewFontFamily,
      previewFontSize,
    } = this.props

    return (
      <DialogContent>
        <div className="advanced-section">
          <h2>Diff</h2>

          <Select
            value={selectedTabSize.toString()}
            label={__DARWIN__ ? 'Tab Size' : 'Tab size'}
            onChange={this.onSelectedTabSizeChanged}
          >
            {AvailableTabSizes.map(n => (
              <option key={n} value={n}>
                {n === tabSizeDefault ? `${n} (default)` : n}
              </option>
            ))}
          </Select>

          <fieldset
            role="radiogroup"
            style={{ margin: '8px 0 0 0', padding: 0 }}
          >
            <legend style={{ marginBottom: 4 }}>Diff display</legend>
            <div style={{ display: 'flex', gap: 'var(--spacing)' }}>
              <RadioButton
                value="Unified"
                checked={!showSideBySideDiff}
                label="Unified"
                onSelected={this.onUnifiedSelected}
              />
              <RadioButton
                value="Split"
                checked={showSideBySideDiff}
                label="Split"
                onSelected={this.onSideBySideSelected}
              />
            </div>
          </fieldset>

          <div style={{ marginTop: 8 }}>
            <Checkbox
              label="Hide whitespace changes"
              value={hideWhitespaceInDiff ? CheckboxValue.On : CheckboxValue.Off}
              onChange={this.onHideWhitespaceChangesChanged}
            />
            <Checkbox
              label="Show check marks in the diff"
              value={showDiffCheckMarks ? CheckboxValue.On : CheckboxValue.Off}
              onChange={this.onShowDiffCheckMarksChanged}
              ariaDescribedBy="diff-checkmarks-setting-description"
            />
            <p
              id="diff-checkmarks-setting-description"
              className="git-settings-description"
              style={{ marginTop: 4 }}
            >
              When enabled, check marks will be displayed alongside line numbers
              in the diff when committing.
            </p>
          </div>
        </div>

        <div className="advanced-section">
          <h2>Diff Code</h2>

          <Row>
            <TextBox
              label="Font family"
              placeholder="Default (app monospace)"
              value={diffFontFamily}
              onValueChanged={this.props.onDiffFontFamilyChanged}
            />
          </Row>

          <Select
            label="Font size"
            value={diffFontSize.toString()}
            onChange={this.onDiffFontSizeChanged}
          >
            {DiffFontSizes.map(size => (
              <option key={size} value={size}>
                {size === diffFontSizeDefault
                  ? `${size}px (default)`
                  : `${size}px`}
              </option>
            ))}
          </Select>

          <div
            className="diff-font-preview-box"
            style={{
              fontFamily: diffFontFamily || 'var(--font-family-monospace)',
              fontSize: `${diffFontSize}px`,
            }}
          >
            <div>+ const greeting = &quot;Hello GitHub Desktop&quot;</div>
            <div>- const greeting = &quot;Hello World&quot;</div>
          </div>
        </div>

        <div className="advanced-section">
          <h2>Markdown Preview</h2>

          <Row>
            <TextBox
              label="Font family"
              placeholder="Default (app UI font)"
              value={previewFontFamily}
              onValueChanged={this.props.onPreviewFontFamilyChanged}
            />
          </Row>

          <Select
            label="Font size"
            value={previewFontSize.toString()}
            onChange={this.onPreviewFontSizeChanged}
          >
            {PreviewFontSizes.map(size => (
              <option key={size} value={size}>
                {size === previewFontSizeDefault
                  ? `${size}px (default)`
                  : `${size}px`}
              </option>
            ))}
          </Select>

          <div
            className="diff-font-preview-box"
            style={{
              fontFamily:
                previewFontFamily ||
                '-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif',
              fontSize: `${previewFontSize}px`,
            }}
          >
            <strong>Preview Heading</strong> - Tiếng Việt &amp; English sample
            text.
          </div>
        </div>

        <Row>
          <Button onClick={this.onResetDefaults}>Reset to defaults</Button>
        </Row>
      </DialogContent>
    )
  }
}
