import * as React from 'react'
import classNames from 'classnames'

import { Image } from '../../../models/diff'
import { convertDDSImage } from './dds-converter'
import {
  DefaultImageZoomState,
  IImageZoomState,
  clampPan,
  toggleClickZoom,
  zoomByWheel,
} from './image-zoom'

interface IImageProps {
  /** The image contents to render */
  readonly image: Image

  /** Optional styles to apply to the image container */
  readonly style?: React.CSSProperties

  /** callback to fire after the image has been loaded */
  readonly onElementLoad?: (img: HTMLImageElement) => void

  /** Whether mouse wheel / click zoom is enabled (defaults to true) */
  readonly zoomable?: boolean

  /** Optional controlled zoom state (used to sync multiple images) */
  readonly zoom?: IImageZoomState

  /** Called when zoom state changes */
  readonly onZoomChange?: (zoom: IImageZoomState) => void
}

interface IImageState {
  readonly imageSource: string | null
  readonly zoom: IImageZoomState
  readonly isDragging: boolean
}

interface IDragOrigin {
  readonly clientX: number
  readonly clientY: number
  readonly panX: number
  readonly panY: number
}

const DragThresholdSquared = 16

export class ImageContainer extends React.Component<IImageProps, IImageState> {
  private wrapperRef: HTMLDivElement | null = null
  private dragOrigin: IDragOrigin | null = null
  private didDrag = false

  public constructor(props: IImageProps) {
    super(props)
    this.state = {
      imageSource: null,
      zoom: DefaultImageZoomState,
      isDragging: false,
    }
  }

  public loadImage(image: Image) {
    if (image.mediaType === 'image/vnd-ms.dds') {
      try {
        const dataURL = convertDDSImage(image.rawContents)
        this.setState({
          imageSource: dataURL,
        })
      } catch (error) {
        console.error('Error loading DDS image:', error)
        this.setState({ imageSource: null })
      }
    } else {
      this.setState({
        imageSource: `data:${image.mediaType};base64,${image.contents}`,
      })
    }
  }

  public componentDidMount() {
    const { image } = this.props
    this.loadImage(image)
  }

  public componentDidUpdate(prevProps: IImageProps) {
    const { image } = this.props
    if (image === prevProps.image) {
      return
    }

    if (this.props.zoom === undefined) {
      this.setState({ zoom: DefaultImageZoomState })
    }
    this.loadImage(image)
  }

  public componentWillUnmount() {
    this.detachWheelListener(this.wrapperRef)
    this.detachDragListeners()
  }

  private isZoomable(): boolean {
    return this.props.zoomable !== false
  }

  private getZoom(): IImageZoomState {
    return this.props.zoom ?? this.state.zoom
  }

  private updateZoom(nextZoom: IImageZoomState) {
    if (this.props.onZoomChange) {
      this.props.onZoomChange(nextZoom)
    }
    if (this.props.zoom === undefined) {
      this.setState({ zoom: nextZoom })
    }
  }

  private onWrapperRef = (el: HTMLDivElement | null) => {
    if (this.wrapperRef === el) {
      return
    }
    this.detachWheelListener(this.wrapperRef)
    this.wrapperRef = el
    if (el) {
      el.addEventListener('wheel', this.onWheel, { passive: false })
    }
  }

  private detachWheelListener(el: HTMLDivElement | null) {
    if (el) {
      el.removeEventListener('wheel', this.onWheel)
    }
  }

  private onWheel = (e: WheelEvent) => {
    if (!this.isZoomable() || !this.wrapperRef) {
      return
    }

    e.preventDefault()

    let deltaY = e.deltaY
    if (e.deltaMode === WheelEvent.DOM_DELTA_LINE) {
      deltaY *= 16
    } else if (e.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
      deltaY *= 400
    }

    if (deltaY === 0) {
      return
    }

    const rect = this.wrapperRef.getBoundingClientRect()
    const nextZoom = zoomByWheel(
      this.getZoom(),
      deltaY,
      e.clientX,
      e.clientY,
      rect
    )
    this.updateZoom(nextZoom)
  }

  private onMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!this.isZoomable() || e.button !== 0) {
      return
    }

    const zoom = this.getZoom()
    this.didDrag = false
    this.dragOrigin = {
      clientX: e.clientX,
      clientY: e.clientY,
      panX: zoom.panX,
      panY: zoom.panY,
    }

    window.addEventListener('mousemove', this.onWindowMouseMove)
    window.addEventListener('mouseup', this.onWindowMouseUp)
  }

  private onWindowMouseMove = (e: MouseEvent) => {
    if (!this.dragOrigin || !this.wrapperRef) {
      return
    }

    const dx = e.clientX - this.dragOrigin.clientX
    const dy = e.clientY - this.dragOrigin.clientY

    if (!this.didDrag && dx * dx + dy * dy > DragThresholdSquared) {
      this.didDrag = true
      if (this.getZoom().scale > 1) {
        this.setState({ isDragging: true })
      }
    }

    if (this.didDrag) {
      const zoom = this.getZoom()
      if (zoom.scale > 1) {
        const rect = this.wrapperRef.getBoundingClientRect()
        const clamped = clampPan(
          this.dragOrigin.panX + dx,
          this.dragOrigin.panY + dy,
          zoom.scale,
          rect.width,
          rect.height
        )
        this.updateZoom({
          scale: zoom.scale,
          panX: clamped.panX,
          panY: clamped.panY,
        })
      }
    }
  }

  private onWindowMouseUp = () => {
    this.detachDragListeners()
    this.dragOrigin = null
    if (this.state.isDragging) {
      this.setState({ isDragging: false })
    }
  }

  private detachDragListeners() {
    window.removeEventListener('mousemove', this.onWindowMouseMove)
    window.removeEventListener('mouseup', this.onWindowMouseUp)
  }

  private onClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!this.isZoomable() || !this.wrapperRef) {
      return
    }

    if (this.didDrag) {
      this.didDrag = false
      return
    }

    const rect = this.wrapperRef.getBoundingClientRect()
    const nextZoom = toggleClickZoom(this.getZoom(), e.clientX, e.clientY, rect)
    this.updateZoom(nextZoom)
  }

  private onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!this.isZoomable() || !this.wrapperRef) {
      return
    }

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      const rect = this.wrapperRef.getBoundingClientRect()
      const nextZoom = toggleClickZoom(
        this.getZoom(),
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
        rect
      )
      this.updateZoom(nextZoom)
    }
  }

  public render() {
    const { imageSource } = this.state
    if (!imageSource) {
      return null
    }

    const zoomable = this.isZoomable()
    const zoom = this.getZoom()
    const isZoomedIn = zoomable && zoom.scale > 1
    const isScaled = zoomable && zoom.scale !== 1

    const imgStyle: React.CSSProperties = {
      ...this.props.style,
      transformOrigin: 'center center',
      transform: isScaled
        ? `translate3d(${zoom.panX}px, ${zoom.panY}px, 0) scale(${zoom.scale})`
        : undefined,
    }

    const wrapperClassName = classNames('image-wrapper', {
      zoomable,
      zoomed: isZoomedIn,
      'zoomed-out': zoomable && zoom.scale < 1,
      dragging: this.state.isDragging,
    })

    return (
      <div
        className={wrapperClassName}
        ref={this.onWrapperRef}
        role={zoomable ? 'button' : undefined}
        tabIndex={zoomable ? 0 : undefined}
        aria-label={
          zoomable
            ? isZoomedIn
              ? 'Zoom out image'
              : 'Zoom in image'
            : undefined
        }
        onMouseDown={this.onMouseDown}
        onClick={this.onClick}
        onKeyDown={this.onKeyDown}
      >
        <img
          src={imageSource}
          style={imgStyle}
          onLoad={this.onLoad}
          draggable={false}
          alt=""
        />
      </div>
    )
  }

  private onLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    if (this.props.onElementLoad) {
      this.props.onElementLoad(e.currentTarget)
    }
  }
}
