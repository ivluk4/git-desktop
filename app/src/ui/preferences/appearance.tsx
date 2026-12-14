import * as React from 'react'
import {
  ApplicationTheme,
  supportsSystemThemeChanges,
  getCurrentlyAppliedTheme,
} from '../lib/application-theme'
import { TitleBarStyle } from '../lib/title-bar-style'
import { Row } from '../lib/row'
import { DialogContent } from '../dialog'
import { RadioGroup } from '../lib/radio-group'
import { Checkbox, CheckboxValue } from '../lib/checkbox'
import { Select } from '../lib/select'
import { encodePathAsUrl } from '../../lib/path'
import { SeasonalSnowMode } from '../../lib/app-state'

interface IAppearanceProps {
  readonly selectedTheme: ApplicationTheme
  readonly onSelectedThemeChanged: (theme: ApplicationTheme) => void
  readonly titleBarStyle: TitleBarStyle
  readonly onTitleBarStyleChanged: (titleBarStyle: TitleBarStyle) => void
  readonly seasonalSnowMode: SeasonalSnowMode
  readonly onSeasonalSnowModeChanged: (mode: SeasonalSnowMode) => void
  readonly underlineLinks: boolean
  readonly onUnderlineLinksChanged: (value: boolean) => void
}

interface IAppearanceState {
  readonly selectedTheme: ApplicationTheme | null
  readonly titleBarStyle: TitleBarStyle
}

export class Appearance extends React.Component<
  IAppearanceProps,
  IAppearanceState
> {
  public constructor(props: IAppearanceProps) {
    super(props)

    const usePropTheme =
      props.selectedTheme !== ApplicationTheme.System ||
      supportsSystemThemeChanges()

    this.state = {
      selectedTheme: usePropTheme ? props.selectedTheme : null,
      titleBarStyle: props.titleBarStyle,
    }

    if (!usePropTheme) {
      this.initializeSelectedTheme()
    }
  }

  public async componentDidUpdate(prevProps: IAppearanceProps) {
    if (prevProps === this.props) {
      return
    }

    const usePropTheme =
      this.props.selectedTheme !== ApplicationTheme.System ||
      supportsSystemThemeChanges()

    const selectedTheme = usePropTheme
      ? this.props.selectedTheme
      : await getCurrentlyAppliedTheme()

    this.setState({ selectedTheme })
  }

  private initializeSelectedTheme = async () => {
    const selectedTheme = await getCurrentlyAppliedTheme()
    this.setState({ selectedTheme })
  }

  private onSelectedThemeChanged = (theme: ApplicationTheme) => {
    this.props.onSelectedThemeChanged(theme)
  }

  private onSelectChanged = (event: React.FormEvent<HTMLSelectElement>) => {
    const titleBarStyle = event.currentTarget.value as TitleBarStyle
    this.setState({ titleBarStyle })
    this.props.onTitleBarStyleChanged(titleBarStyle)
  }

  private onSeasonalSnowModeChanged = (
    event: React.FormEvent<HTMLSelectElement>
  ) => {
    this.props.onSeasonalSnowModeChanged(
      event.currentTarget.value as SeasonalSnowMode
    )
  }

  private onUnderlineLinksChanged = (
    event: React.FormEvent<HTMLInputElement>
  ) => {
    this.props.onUnderlineLinksChanged(event.currentTarget.checked)
  }

  public renderThemeSwatch = (theme: ApplicationTheme) => {
    const darkThemeImage = encodePathAsUrl(__dirname, 'static/ghd_dark.svg')
    const lightThemeImage = encodePathAsUrl(__dirname, 'static/ghd_light.svg')

    switch (theme) {
      case ApplicationTheme.Light:
        return (
          <span>
            <img src={lightThemeImage} alt="" />
            <span className="theme-value-label">Light</span>
          </span>
        )
      case ApplicationTheme.Dark:
        return (
          <span>
            <img src={darkThemeImage} alt="" />
            <span className="theme-value-label">Dark</span>
          </span>
        )
      case ApplicationTheme.System:
        /** Why three images? The system theme swatch uses the first image
         * positioned relatively to get the label container size and uses the
         * second and third positioned absolutely over first and third one
         * clipped in half to render a split dark and light theme swatch. */
        return (
          <span>
            <span className="system-theme-swatch">
              <img src={lightThemeImage} alt="" />
              <img src={lightThemeImage} alt="" />
              <img src={darkThemeImage} alt="" />
            </span>
            <span className="theme-value-label">System</span>
          </span>
        )
    }
  }

  private renderTitleBarAndSeasonalSection() {
    return (
      <>
        <div className="appearance-section" style={{ marginTop: 14 }}>
          <h2>Title bar style</h2>
          <Select
            value={this.state.titleBarStyle}
            onChange={this.onSelectChanged}
          >
            <option value="native">Native</option>
            <option value="custom">Custom</option>
          </Select>
        </div>

        <div className="appearance-section" style={{ marginTop: 14 }}>
          <h2 id="seasonal-heading">Seasonal</h2>
          <Select
            value={this.props.seasonalSnowMode}
            onChange={this.onSeasonalSnowModeChanged}
          >
            <option value="auto">Auto</option>
            <option value="on">On</option>
            <option value="off">Off</option>
          </Select>
        </div>
      </>
    )
  }

  private renderSelectedTheme() {
    const { selectedTheme } = this.state

    if (selectedTheme == null) {
      return <Row>Loading system theme</Row>
    }

    const themes = [
      ApplicationTheme.Light,
      ApplicationTheme.Dark,
      ...(supportsSystemThemeChanges() ? [ApplicationTheme.System] : []),
    ]

    return (
      <div className="appearance-section">
        <h2 id="theme-heading">Theme</h2>
        <Row>
          <RadioGroup<ApplicationTheme>
            ariaLabelledBy="theme-heading"
            className="theme-selector"
            selectedKey={selectedTheme}
            radioButtonKeys={themes}
            onSelectionChanged={this.onSelectedThemeChanged}
            renderRadioButtonLabelContents={this.renderThemeSwatch}
          />
        </Row>
      </div>
    )
  }

  private renderExampleLink() {
    // The example link is rendered with inline style to override the global setting.
    const style = {
      textDecoration: this.props.underlineLinks ? 'underline' : 'none',
    }

    return (
      <span className="link-button-component" style={style}>
        This is an example link
      </span>
    )
  }

  private renderAccessibilitySection() {
    return (
      <div className="appearance-section" style={{ marginTop: 14 }}>
        <h2>Accessibility</h2>
        <Checkbox
          label="Underline links"
          value={
            this.props.underlineLinks ? CheckboxValue.On : CheckboxValue.Off
          }
          onChange={this.onUnderlineLinksChanged}
          ariaDescribedBy="underline-setting-description"
        />
        <p
          id="underline-setting-description"
          className="git-settings-description"
          style={{ marginTop: 8 }}
        >
          When enabled, GitHub Desktop will underline links in commit messages,
          comments, and other text fields. This can help make links easier to
          distinguish. {this.renderExampleLink()}
        </p>
      </div>
    )
  }

  public render() {
    return (
      <DialogContent>
        {this.renderSelectedTheme()}
        {this.renderTitleBarAndSeasonalSection()}
        {this.renderAccessibilitySection()}
      </DialogContent>
    )
  }
}
