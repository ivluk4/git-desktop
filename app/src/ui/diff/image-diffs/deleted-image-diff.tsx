import * as React from 'react'

import { Image } from '../../../models/diff'
import { ImageContainer } from './image-container'
import { DefaultImageZoomState, IImageZoomState } from './image-zoom'
import { ImageZoomControls } from './image-zoom-controls'

interface IDeletedImageDiffProps {
  readonly previous: Image
}

interface IDeletedImageDiffState {
  readonly zoom: IImageZoomState
}

/** A component to render when the file has been deleted from the repository */
export class DeletedImageDiff extends React.Component<
  IDeletedImageDiffProps,
  IDeletedImageDiffState
> {
  public constructor(props: IDeletedImageDiffProps) {
    super(props)
    this.state = { zoom: DefaultImageZoomState }
  }

  public componentDidUpdate(prevProps: IDeletedImageDiffProps) {
    if (prevProps.previous !== this.props.previous) {
      this.setState({ zoom: DefaultImageZoomState })
    }
  }

  private onZoomChange = (zoom: IImageZoomState) => {
    this.setState({ zoom })
  }

  public render() {
    return (
      <div className="panel image" id="diff">
        <div className="image-diff-previous">
          <div className="image-diff-header">Deleted</div>
          <ImageContainer
            image={this.props.previous}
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
