import * as React from 'react'
import {
  DefaultImageZoomState,
  IImageZoomState,
  MaxImageZoom,
  MinImageZoom,
  clamp,
} from './image-zoom'

interface IImageZoomControlsProps {
  readonly zoom: IImageZoomState
  readonly onZoomChange: (zoom: IImageZoomState) => void
}

const ZoomStepFactor = 1.25

export class ImageZoomControls extends React.Component<
  IImageZoomControlsProps,
  {}
> {
  private onZoomOut = () => {
    const { zoom, onZoomChange } = this.props
    const rawScale = clamp(
      zoom.scale / ZoomStepFactor,
      MinImageZoom,
      MaxImageZoom
    )
    const nextScale = Math.abs(rawScale - 1) < 0.02 ? 1 : rawScale
    if (nextScale <= 1) {
      onZoomChange({ scale: nextScale, panX: 0, panY: 0 })
      return
    }
    const ratio = nextScale / zoom.scale
    onZoomChange({
      scale: nextScale,
      panX: zoom.panX * ratio,
      panY: zoom.panY * ratio,
    })
  }

  private onZoomIn = () => {
    const { zoom, onZoomChange } = this.props
    const rawScale = clamp(
      zoom.scale * ZoomStepFactor,
      MinImageZoom,
      MaxImageZoom
    )
    const nextScale = Math.abs(rawScale - 1) < 0.02 ? 1 : rawScale
    if (nextScale <= 1) {
      onZoomChange({ scale: nextScale, panX: 0, panY: 0 })
      return
    }
    const ratio = nextScale / zoom.scale
    onZoomChange({
      scale: nextScale,
      panX: zoom.panX * ratio,
      panY: zoom.panY * ratio,
    })
  }

  private onReset = () => {
    this.props.onZoomChange(DefaultImageZoomState)
  }

  public render() {
    const { scale } = this.props.zoom
    const percentage = Math.round(scale * 100)
    const isMin = scale <= MinImageZoom
    const isMax = scale >= MaxImageZoom
    const isDefault = Math.abs(scale - 1) < 0.001

    return (
      <div
        className="image-zoom-controls"
        role="group"
        aria-label="Image zoom controls"
      >
        <button
          type="button"
          className="image-zoom-button"
          onClick={this.onZoomOut}
          disabled={isMin}
          aria-label="Zoom out"
        >
          −
        </button>
        <button
          type="button"
          className="image-zoom-reset"
          onClick={this.onReset}
          disabled={isDefault}
          aria-label={`Zoom ${percentage}%`}
        >
          {percentage}%
        </button>
        <button
          type="button"
          className="image-zoom-button"
          onClick={this.onZoomIn}
          disabled={isMax}
          aria-label="Zoom in"
        >
          +
        </button>
      </div>
    )
  }
}
