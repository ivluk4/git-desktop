import * as React from 'react'

import { Image } from '../../../models/diff'
import { ImageContainer } from './image-container'
import { DefaultImageZoomState, IImageZoomState } from './image-zoom'
import { ImageZoomControls } from './image-zoom-controls'

interface INewImageDiffProps {
  readonly current: Image
}

interface INewImageDiffState {
  readonly zoom: IImageZoomState
}

/** A component to render when a new image has been added to the repository */
export class NewImageDiff extends React.Component<
  INewImageDiffProps,
  INewImageDiffState
> {
  public constructor(props: INewImageDiffProps) {
    super(props)
    this.state = { zoom: DefaultImageZoomState }
  }

  public componentDidUpdate(prevProps: INewImageDiffProps) {
    if (prevProps.current !== this.props.current) {
      this.setState({ zoom: DefaultImageZoomState })
    }
  }

  private onZoomChange = (zoom: IImageZoomState) => {
    this.setState({ zoom })
  }

  public render() {
    return (
      <div className="panel image" id="diff">
        <div className="image-diff-current">
          <div className="image-diff-header">Added</div>
          <ImageContainer
            image={this.props.current}
            zoom={this.state.zoom}
            onZoomChange={this.onZoomChange}
          />
        </div>
        <div className="image-diff-toolbar">
          <ImageZoomControls
            zoom={this.state.zoom}
            onZoomChange={this.onZoomChange}
          />
        </div>
      </div>
    )
  }
}
